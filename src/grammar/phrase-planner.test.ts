import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { parseChord } from "../domain/chord/parser";
import type { ChordToneSpec, ParsedChord } from "../domain/chord/model";
import type { ArrangementPresetId } from "../domain/config";
import { fraction, type Fraction } from "../domain/fraction";
import type { PerformerProfile, VocalPlacementRole } from "../domain/performer";
import { pitchMidiNumber, type Alter, type KeySignature, type SpelledPitch, type Step } from "../domain/pitch";
import { loadFrozenWagAuthority } from "./authority";
import {
  chordToneCandidates,
  classifyNct,
  decisionTiming,
  diatonicIndex,
  entryCost,
  genericIntervalClass,
  isDiatonicStep,
  keyDiatonicAlters,
  nctCandidates,
  nodeCost,
  orderCandidates,
  planRun,
  reachability,
  runCandidateLayers,
  solveLayeredDp,
  sourceToneSpellingExclusionCount,
  transitionCost,
  type LayeredDpProblem,
  type PlannerCandidate,
  type PlannerDecision,
  type PlannerProfile,
  type PositionInRun,
  type ReachabilityDecision,
  type RunInput,
  type RunPlan,
} from "./phrase-planner";
import { loadPhrasePlannerConfig, type PhrasePlannerConfig } from "./phrase-planner-config";

// ---------------------------------------------------------------------------------------------------------------
// Fixtures and helpers

let config: PhrasePlannerConfig;
let profiles: Readonly<Record<ArrangementPresetId, PlannerProfile>>;

beforeAll(async () => {
  config = await loadPhrasePlannerConfig();
  const authority = await loadFrozenWagAuthority();
  profiles = authority.presetProfiles.profiles;
});

const C_MAJOR: KeySignature = { tonic: { step: "C", alter: 0 }, mode: "major" };
const FLAT: Readonly<Record<string, Alter>> = { "": 0, "#": 1, b: -1, "##": 2, bb: -2 };

function P(text: string): SpelledPitch {
  const match = /^([A-G])(##|bb|#|b)?(-?\d)$/.exec(text);
  if (!match) throw new RangeError(`bad pitch ${text}`);
  return { step: match[1] as Step, alter: FLAT[match[2] ?? ""], octave: Number(match[3]) };
}

function name(pitch: SpelledPitch): string {
  return `${pitch.step}${pitch.alter === 1 ? "#" : pitch.alter === -1 ? "b" : pitch.alter === 2 ? "##" : pitch.alter === -2 ? "bb" : ""}${pitch.octave}`;
}

/** Candidate display name; generated NCT candidates carry a trailing `*`. */
function label(candidate: Pick<PlannerCandidate, "kind" | "pitch">): string {
  return `${name(candidate.pitch)}${candidate.kind === "CHORD_TONE" ? "" : "*"}`;
}

function chordOf(symbol: string): ParsedChord {
  const parsed = parseChord(symbol);
  if (parsed.status !== "ok") throw new RangeError(`chord ${symbol} did not parse`);
  return parsed.chord;
}

const frac = (value: number | readonly [number, number]): Fraction => typeof value === "number" ? fraction(value) : fraction(value[0], value[1]);

const METERS = {
  "4/4": { numerator: 4, denominator: 4, pulse: fraction(1) },
  "2/4": { numerator: 2, denominator: 4, pulse: fraction(1) },
  "6/8": { numerator: 6, denominator: 8, pulse: fraction(3, 2) },
} as const;

interface DecisionSpec {
  readonly lead: string;
  readonly chord: string;
  readonly offset?: number | readonly [number, number];
  readonly beats?: number | readonly [number, number];
  readonly meter?: keyof typeof METERS;
  readonly key?: KeySignature;
  readonly anchorToneLock?: ChordToneSpec;
  readonly pitchLock?: string;
  readonly shuffleTones?: boolean;
}

function decision(spec: DecisionSpec): PlannerDecision {
  const meter = METERS[spec.meter ?? "4/4"];
  const timing = decisionTiming(config, { meter, offset: frac(spec.offset ?? 0), duration: frac(spec.beats ?? 1), pulse: meter.pulse });
  const chord = chordOf(spec.chord);
  const lead = P(spec.lead);
  return {
    lead,
    leadMidi: pitchMidiNumber(lead),
    chord: spec.shuffleTones ? { ...chord, tones: [...chord.tones].reverse() } : chord,
    key: spec.key ?? C_MAJOR,
    weight: timing.weight,
    strong: timing.strong,
    shortEnough: timing.shortEnough,
    ...(spec.anchorToneLock ? { anchorToneLock: spec.anchorToneLock } : {}),
    ...(spec.pitchLock ? { pitchLock: P(spec.pitchLock) } : {}),
  };
}

function performer(hard: readonly [string, string], comfortable?: readonly [string, string], preferred?: readonly [string, string]): PerformerProfile {
  const range = (pair: readonly [string, string]) => ({ low: P(pair[0]), high: P(pair[1]) });
  return {
    id: "pf:1", displayName: "Harmony",
    hardRange: range(hard),
    comfortableRange: range(comfortable ?? hard),
    ...(preferred ? { preferredTessitura: range(preferred) } : {}),
  };
}

const WIDE = performer(["C2", "C7"]);

interface RunSpec {
  readonly decisions: readonly PlannerDecision[];
  readonly role?: VocalPlacementRole;
  readonly performer?: PerformerProfile;
  readonly preset?: ArrangementPresetId;
  readonly finalIndex?: number;
  readonly entryFrom?: string;
  readonly primary?: readonly (number | null)[];
  readonly restrict?: RunInput["restrict"];
  readonly trace?: boolean;
}

function run(spec: RunSpec): RunInput {
  const preset = spec.preset ?? "standard";
  return {
    decisions: spec.decisions,
    role: spec.role ?? "upper",
    performer: spec.performer ?? WIDE,
    profile: profiles[preset],
    config,
    ...(spec.finalIndex !== undefined ? { finalIndex: spec.finalIndex } : {}),
    ...(spec.entryFrom ? { entryFrom: P(spec.entryFrom) } : {}),
    ...(spec.primary ? { primary: spec.primary } : {}),
    ...(spec.restrict ? { restrict: spec.restrict } : {}),
    ...(spec.trace ? { trace: true } : {}),
  };
}

const ROOT_TONE: ChordToneSpec = { degree: 1, alteration: 0, role: "root", origin: "root" };

/** A hand-made candidate for direct cost-function tests. */
function candidate(text: string, lead: string, overrides: Partial<PlannerCandidate> = {}): PlannerCandidate {
  const pitch = P(text);
  return {
    kind: "CHORD_TONE", pitch, midi: pitchMidiNumber(pitch), tone: ROOT_TONE, toneOrdinal: 0,
    genericClass: genericIntervalClass(pitch, P(lead)), isColorRole: false, ord: 0, ...overrides,
  };
}

function generated(text: string, lead: string, vocabulary: "lead-parallel" | "colour-parallel", leadIntervalClass: 3 | 6): PlannerCandidate {
  const { tone, ...rest } = candidate(text, lead);
  void tone;
  return { ...rest, kind: vocabulary === "lead-parallel" ? "LEAD_PARALLEL_NCT" : "COLOUR_PARALLEL_NCT", genericClass: leadIntervalClass, nct: { vocabulary, leadIntervalClass } };
}

function planned(input: RunInput): RunPlan {
  const plan = planRun({ ...input, trace: true });
  if (plan === "infeasible") throw new Error("expected a feasible run");
  return plan;
}

/** name -> { node cost, J } of every lattice node of one layer of a traced plan. */
function layerTable(plan: RunPlan, layer: number): Record<string, { readonly node: number; readonly J: number | null }> {
  return Object.fromEntries((plan.trace ?? [])[layer].map((entry) => [label(entry.candidate), { node: entry.nodeCost, J: entry.costToGo }]));
}

const pathNames = (plan: RunPlan): string[] => plan.path.map(label);

function lcg(seed: number): (limit: number) => number {
  let state = seed >>> 0;
  return (limit) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % limit;
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Decision weight

describe("decision weight (design §2.6.1)", () => {
  const weight = (meter: keyof typeof METERS, offset: number | readonly [number, number], beats: number | readonly [number, number]) =>
    decisionTiming(config, { meter: METERS[meter], offset: frac(offset), duration: frac(beats), pulse: METERS[meter].pulse });

  it("adds the strong-onset bonus to the duration class in 4/4", () => {
    // One pulse long: D = 2; strong onsets are beats 1 and 3 (offsets 0 and 2).
    expect([0, 1, 2, 3].map((offset) => weight("4/4", offset, 1).weight)).toEqual([3, 2, 3, 2]);
    expect([0, 1, 2, 3].map((offset) => weight("4/4", offset, 1).strong)).toEqual([true, false, true, false]);
    // Duration classes: half a pulse D = 1, one pulse D = 2, two or more pulses D = 3.
    expect(weight("4/4", 1, [1, 2]).weight).toBe(1);
    expect(weight("4/4", 1, 1).weight).toBe(2);
    expect(weight("4/4", 1, 2).weight).toBe(3);
    expect(weight("4/4", 0, 2).weight).toBe(4);
    expect(weight("4/4", 0, 4).weight).toBe(4);
    expect(weight("4/4", 0, [1, 2]).weight).toBe(2);
    expect(weight("4/4", 0, [3, 2]).weight).toBe(3);
  });

  it("uses the 2/4 and 6/8 strong onsets and pulses", () => {
    expect([0, 1].map((offset) => weight("2/4", offset, 1).weight)).toEqual([3, 2]);
    // 6/8: pulse 3/2 quarter notes; strong onsets are the first and the fourth eighth (offsets 0 and 3/2).
    const offsets: readonly (number | readonly [number, number])[] = [0, [1, 2], [3, 2]];
    expect(offsets.map((offset) => weight("6/8", offset, [3, 2]).strong)).toEqual([true, false, true]);
    expect(weight("6/8", 0, [3, 4]).weight).toBe(2);
    expect(weight("6/8", [1, 2], [3, 4]).weight).toBe(1);
    expect(weight("6/8", [3, 2], [3, 2]).weight).toBe(3);
    expect(weight("6/8", [3, 2], 3).weight).toBe(4);
    expect(weight("6/8", [1, 2], [1, 2]).weight).toBe(1);
    expect(weight("6/8", 0, 3).weight).toBe(4);
  });

  it("flags decisions of at most one primary pulse as short enough", () => {
    expect(weight("4/4", 1, [1, 2]).shortEnough).toBe(true);
    expect(weight("4/4", 1, 1).shortEnough).toBe(true);
    expect(weight("4/4", 1, [3, 2]).shortEnough).toBe(false);
    expect(weight("6/8", 0, [3, 2]).shortEnough).toBe(true);
    expect(weight("6/8", 0, 2).shortEnough).toBe(false);
  });

  it("rejects a meter the planner config does not know", () => {
    expect(() => decisionTiming(config, { meter: { numerator: 3, denominator: 4 }, offset: fraction(0), duration: fraction(1), pulse: fraction(1) }))
      .toThrow("PHRASE_PLANNER_METER_UNSUPPORTED");
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 2. Node cost

describe("node cost (design §2.6.2)", () => {
  // Lead C4 on weak onsets (offsets 1 and 3), one pulse long: w = 2. No range cost: comfortable = hard = C2..C7.
  const weak = () => run({ decisions: [decision({ lead: "C4", chord: "C", offset: 1 }), decision({ lead: "C4", chord: "C", offset: 3 })] });

  it("charges the vertical interval table times the weight, plus the distance terms", () => {
    const node = (text: string) => nodeCost(weak(), 0, candidate(text, "C4"));
    expect(node("Db4")).toBe(26); // m2: 13 * w
    expect(node("D4")).toBe(18); // M2: 9 * w
    expect([node("Eb4"), node("E4"), node("Ab4"), node("A4")]).toEqual([0, 0, 0, 0]); // 3rds and 6ths
    expect([node("F4"), node("F#4"), node("G4")]).toEqual([10, 10, 10]); // P4, tritone, P5: 5 * w
    expect(node("Bb4")).toBe(18 + 4); // m7: 9 * w, plus 2 * w for 10..12 semitones
    expect(node("B4")).toBe(26 + 4); // M7: 13 * w, plus 2 * w
    expect(node("C5")).toBe(14 + 4); // octave: 7 * w, plus 2 * w at 12 semitones
    expect(node("Db5")).toBe(26 + 6); // 13 semitones: 13 * w, plus 3 * w beyond 12
    expect(node("E5")).toBe(0 + 6); // compound 3rd: 0 + 3 * w
  });

  it("scales the vertical cost with the decision weight", () => {
    const strongLong = run({ decisions: [decision({ lead: "C4", chord: "C", offset: 0, beats: 2 }), decision({ lead: "C4", chord: "C", offset: 2 })] });
    expect(strongLong.decisions[0].weight).toBe(4);
    expect(nodeCost(strongLong, 0, candidate("G4", "C4"))).toBe(20);
    const half = run({ decisions: [decision({ lead: "C4", chord: "C", offset: 1, beats: [1, 2] }), decision({ lead: "C4", chord: "C", offset: [3, 2], beats: [1, 2] })] });
    expect(half.decisions[0].weight).toBe(1);
    expect(nodeCost(half, 0, candidate("G4", "C4"))).toBe(5);
  });

  it("charges comfortable-range and preferred-tessitura misses", () => {
    const base = [decision({ lead: "C4", chord: "C", offset: 1 }), decision({ lead: "C4", chord: "C", offset: 3 })];
    const outsideComfortable = run({ decisions: base, performer: performer(["C2", "C7"], ["F4", "A4"]) });
    expect(nodeCost(outsideComfortable, 0, candidate("E4", "C4"))).toBe(6); // 3 * w
    const preferred = run({ decisions: base, performer: performer(["C2", "C7"], ["C4", "B4"], ["F4", "A4"]) });
    expect(nodeCost(preferred, 0, candidate("E4", "C4"))).toBe(2); // inside comfortable, outside preferred: 1 * w
    expect(nodeCost(preferred, 0, candidate("Ab4", "C4"))).toBe(0); // inside preferred
    const noPreferred = run({ decisions: base, performer: performer(["C2", "C7"], ["C4", "B4"]) });
    expect(nodeCost(noPreferred, 0, candidate("E4", "C4"))).toBe(0); // no preferredTessitura: no preferred cost
  });

  it("charges Source colour-role chord tones only when the preset forbids colour tones", () => {
    const colour = candidate("E4", "C4", { isColorRole: true, tone: { degree: 9, alteration: 0, role: "color", origin: "extension" } });
    const decisions = [decision({ lead: "C4", chord: "C", offset: 1 }), decision({ lead: "C4", chord: "C", offset: 3 })];
    expect(nodeCost(run({ decisions, preset: "simple" }), 0, colour)).toBe(8); // 4 * w
    expect(nodeCost(run({ decisions, preset: "standard" }), 0, colour)).toBe(0);
    expect(nodeCost(run({ decisions, preset: "full" }), 0, colour)).toBe(0);
  });

  it("charges the two generated NCT kinds their flat and weighted costs", () => {
    const decisions = [decision({ lead: "D4", chord: "C", offset: 1 }), decision({ lead: "D4", chord: "C", offset: 3 })];
    expect(nodeCost(run({ decisions }), 0, generated("F4", "D4", "lead-parallel", 3))).toBe(1);
    const halfBeat = [decision({ lead: "G4", chord: "C", offset: 1, beats: [1, 2] }), decision({ lead: "G4", chord: "C", offset: [3, 2] })];
    expect(nodeCost(run({ decisions: halfBeat, preset: "full" }), 0, generated("B4", "G4", "colour-parallel", 3))).toBe(2 + 1); // 2 + w, w = 1
    const oneBeat = [decision({ lead: "G4", chord: "C", offset: 1 }), decision({ lead: "G4", chord: "C", offset: 3 })];
    expect(nodeCost(run({ decisions: oneBeat, preset: "full" }), 0, generated("B4", "G4", "colour-parallel", 3))).toBe(2 + 2);
  });

  it("charges the phrase-final term unless the final pitch is a chord-tone generic 3rd or 6th", () => {
    const decisions = [decision({ lead: "C4", chord: "C", offset: 1 }), decision({ lead: "C4", chord: "C", offset: 3 })];
    const final = run({ decisions, finalIndex: 1 });
    expect(nodeCost(final, 1, candidate("E4", "C4"))).toBe(0); // generic 3rd
    expect(nodeCost(final, 1, candidate("A4", "C4"))).toBe(0); // generic 6th
    expect(nodeCost(final, 1, candidate("G4", "C4"))).toBe(10 + 4); // generic 5th: 5 * w + 4
    expect(nodeCost(final, 1, candidate("C5", "C4"))).toBe(14 + 4 + 4); // octave: 7 * w + 2 * w + 4
    expect(nodeCost(final, 1, generated("E4", "C4", "lead-parallel", 3))).toBe(1 + 4); // a generated NCT is not a chord tone
    expect(nodeCost(final, 0, candidate("G4", "C4"))).toBe(10); // not the final decision
    expect(nodeCost(run({ decisions }), 1, candidate("G4", "C4"))).toBe(10); // no final decision in this run
  });

  it("adds the pair-conditioning terms only for a conditioned run and an upper voice that sings", () => {
    const decisions = [decision({ lead: "C4", chord: "C", offset: 1 }), decision({ lead: "C4", chord: "C", offset: 3 })];
    const conditioned = (primary: readonly (number | null)[]) => run({ decisions, role: "lower", primary });
    const e4 = pitchMidiNumber(P("E4"));
    expect(nodeCost(conditioned([e4, e4]), 0, candidate("E3", "C4"))).toBe(0 + 10); // same pitch class: 5 * w
    expect(nodeCost(conditioned([e4, e4]), 0, candidate("G3", "C4"))).toBe(10 + 0); // P4 below the Lead is not pair-related
    expect(nodeCost(conditioned([e4, e4]), 0, candidate("C2", "C4"))).toBe(14 + 6 + 6); // octave 7w + dist(24 semitones) 3w + spacing 28 > 19: 3w
    expect(nodeCost(conditioned([e4, e4]), 0, candidate("F4", "C4"))).toBe(10 + 12); // F4 vs upper E4: harmonic second 6 * w
    expect(nodeCost(conditioned([pitchMidiNumber(P("F4")), e4]), 0, candidate("E4", "C4"))).toBe(0 + 12); // E4 vs upper F4: a minor second
    expect(nodeCost(conditioned([null, null]), 0, candidate("E3", "C4"))).toBe(0); // upper rests: no pair term
    expect(nodeCost(run({ decisions, role: "lower" }), 0, candidate("E3", "C4"))).toBe(0); // not conditioned
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 3. Transition cost

describe("transition cost (design §2.6.3)", () => {
  const still = (preset: ArrangementPresetId = "standard", extra: Partial<RunSpec> = {}) =>
    run({ decisions: [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "C4", chord: "C", offset: 1 })], preset, ...extra });
  const rising = (preset: ArrangementPresetId = "standard") =>
    run({ decisions: [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "D4", chord: "C", offset: 1 })], preset });
  const cost = (input: RunInput, from: string, to: string) =>
    transitionCost(input, 0, candidate(from, name(input.decisions[0].lead)), candidate(to, name(input.decisions[1].lead)));

  it("charges the base leap table and the preferred-leap knee", () => {
    expect(cost(still(), "E4", "G4")).toBe(3); // 3 semitones
    expect(cost(still(), "E4", "A4")).toBe(8); // 5 semitones, preferredMax 5
    expect(cost(still("simple"), "E4", "A4")).toBe(8 + 2); // simple preferredMax 4: +2 per excess semitone
    expect(cost(still(), "E4", "B4")).toBe(14 + 4); // 7 semitones: 14 + 2 * 2
    expect(cost(still(), "E4", "C#5")).toBe(22 + 8); // 9 semitones = standard hard max: 22 + 2 * 4
    expect(cost(still("full"), "E3", "E2")).toBe(38 + 10); // 12 semitones, full preferredMax 7
    expect(cost(still(), "E4", "E4")).toBe(0);
    expect(cost(still(), "E4", "F#4")).toBe(0);
  });

  it("prunes transitions beyond the hard maximum leap", () => {
    expect(cost(still(), "E4", "D5")).toBeUndefined(); // 10 > 9
    expect(cost(still("simple"), "E4", "C5")).toBeUndefined(); // 8 > 7
    expect(cost(still("full"), "E3", "E2")).toBeDefined();
  });

  it("adds the step-lead surcharge only while the Lead moves by one or two semitones", () => {
    expect(cost(rising(), "E4", "A4")).toBe(8 + 5); // Lead C4 -> D4: 5 semitone harmony leap
    expect(cost(rising(), "E4", "G4")).toBe(3 + 2); // 3 semitone harmony leap
    expect(cost(rising(), "E4", "F#4")).toBe(0); // a step: no surcharge
    expect(cost(rising(), "E4", "E4")).toBe(0 + 1); // oblique motion
    const wide = run({ decisions: [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "G4", chord: "C", offset: 1 })] });
    expect(cost(wide, "E4", "A4")).toBe(8); // the Lead leaps a fifth: no surcharge
  });

  it("adds the oblique cost for a held pitch under a moving Lead only", () => {
    expect(cost(rising(), "G4", "G4")).toBe(1);
    expect(cost(still(), "G4", "G4")).toBe(0);
  });

  it("charges parallel perfect intervals with the Lead", () => {
    expect(cost(rising(), "G4", "A4")).toBe(0 + 6); // P5 above C4 -> P5 above D4
    expect(cost(rising(), "C5", "D5")).toBe(0 + 6); // octave -> octave
    expect(cost(rising(), "E4", "F#4")).toBe(0); // parallel 3rds are free
    expect(cost(still(), "G4", "A4")).toBe(0); // the Lead does not move
  });

  it("charges the phrase-final approach by the size of the final leap", () => {
    const final = (extra: Partial<RunSpec> = {}) => run({ decisions: [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "C4", chord: "C", offset: 1 })], finalIndex: 1, ...extra });
    expect(cost(final(), "E4", "G4")).toBe(3 + 2);
    expect(cost(final(), "E4", "A4")).toBe(8 + 6);
    expect(cost(final(), "E4", "F#4")).toBe(0);
    expect(cost(still(), "E4", "A4")).toBe(8);
  });

  it("charges parallel octaves and fifths between the two harmony voices only while both move", () => {
    const lower = (primary: readonly (number | null)[], preset: ArrangementPresetId = "standard") => still(preset, { role: "lower", primary });
    const midi = (text: string) => pitchMidiNumber(P(text));
    expect(cost(lower([midi("E4"), midi("F4")]), "E3", "F3")).toBe(14); // parallel octaves
    expect(cost(lower([midi("E4"), midi("F#4")]), "A3", "B3")).toBe(6); // parallel fifths
    expect(cost(lower([midi("E4"), midi("E4")]), "A3", "B3")).toBe(0); // the upper voice holds: no parallel
    expect(cost(lower([midi("E4"), midi("G4")]), "E3", "F3")).toBe(0); // octave, then a third
    expect(cost(lower([null, midi("F4")]), "E3", "F3")).toBe(0); // the upper voice rests
    expect(cost(lower([midi("E4"), midi("E4")], "full"), "E3", "E2")).toBe(38 + 10); // an octave leap on a held upper note is not parallel
    expect(cost(lower([midi("E4"), midi("E5")], "full"), "E3", "E2")).toBe(38 + 10 + 14);
  });

  it("allows a generated NCT only between chord tones joined by diatonic steps", () => {
    const steps = run({ decisions: [decision({ lead: "D4", chord: "C", offset: 0 }), decision({ lead: "E4", chord: "C", offset: 1 })] });
    const nct = (text: string, lead: string) => generated(text, lead, "lead-parallel", 3);
    expect(transitionCost(steps, 0, candidate("E4", "D4"), nct("F4", "E4"))).toBe(0); // chord tone -> NCT, a step
    expect(transitionCost(steps, 0, nct("F4", "D4"), candidate("G4", "E4"))).toBe(0); // NCT -> chord tone, a step
    expect(transitionCost(steps, 0, nct("F4", "D4"), candidate("A4", "E4"))).toBeUndefined(); // not a step
    expect(transitionCost(steps, 0, nct("F4", "D4"), nct("G4", "E4"))).toBeUndefined(); // NCT -> NCT
    expect(transitionCost(steps, 0, candidate("G4", "D4"), nct("A4", "E4"))).toBe(0);
    expect(transitionCost(steps, 0, candidate("G4", "D4"), nct("B4", "E4"))).toBeUndefined(); // 4 semitones, generic third
    expect(isDiatonicStep(P("B3"), P("C4"), config)).toBe(true);
    expect(isDiatonicStep(P("E4"), P("Fb4"), config)).toBe(false); // a unison in semitones
    expect(isDiatonicStep(P("C4"), P("D#4"), config)).toBe(false); // 3 semitones
    expect(isDiatonicStep(P("C4"), P("B#3"), config)).toBe(false); // letter step but 0 semitones
  });

  it("charges the phrase-entry cost from the previous phrase without a hard-leap prune", () => {
    const entry = (target: string, from?: string) => entryCost(run({
      decisions: [decision({ lead: "C4", chord: "C" })], ...(from ? { entryFrom: from } : {}),
    }), candidate(target, "C4"));
    expect(entry("E4")).toBe(0); // no adjacent sounding pitch
    expect(entry("E4", "E4")).toBe(0);
    expect(entry("G4", "E4")).toBe(3);
    expect(entry("E5", "E4")).toBe(38); // 12 semitones: the last table entry
    expect(entry("G5", "E4")).toBe(38 + 4 * 3); // 15 semitones: 38 + 4 per semitone beyond 12
    expect(entry("E3", "E4")).toBe(38);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 4. Leap table

describe("leap table (design D2)", () => {
  it("is free up to a major second and strictly increasing from a minor third", () => {
    const table = config.leapCostByMotionSemitones;
    expect(table.slice(0, 3)).toEqual([0, 0, 0]);
    expect(table).toHaveLength(13);
    for (let motion = 3; motion <= 12; motion += 1) {
      expect(table[motion], `motion ${motion}`).toBeGreaterThan(table[motion - 1]);
    }
    // Every legal leap of every preset has a table entry.
    for (const preset of ["simple", "standard", "full"] as const) {
      expect(profiles[preset].hardMaxLeapSemitones).toBeLessThan(table.length);
    }
  });

  it("rejects a run whose hard maximum leap exceeds the cost table", () => {
    const profile = { ...profiles.standard, hardMaxLeapSemitones: 13 };
    expect(() => planRun({ ...run({ decisions: [decision({ lead: "C4", chord: "C" })] }), profile })).toThrow("PHRASE_PLANNER_HARD_LEAP_EXCEEDS_COST_TABLE");
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 5. Candidate enumeration

describe("candidate enumeration (design §2.4)", () => {
  const positions = (spec: DecisionSpec, role: VocalPlacementRole, preset: ArrangementPresetId, position: PositionInRun = "inner", range: PerformerProfile = WIDE): string[] =>
    orderCandidates(nctCandidates(decision(spec), role, range, position, config, preset), pitchMidiNumber(P(spec.lead)), config).map(label);

  it("orders candidates by kind, distance to the Lead, tone ordinal, and pitch, with unique ordinals", () => {
    const d = decision({ lead: "D4", chord: "C" });
    const ordered = orderCandidates([
      ...chordToneCandidates(d, "upper", performer(["D4", "C6"])),
      ...nctCandidates(d, "upper", performer(["D4", "C6"]), "inner", config, "simple"),
    ], d.leadMidi, config);
    expect(ordered.map((entry) => entry.ord)).toEqual(ordered.map((_, index) => index));
    expect(ordered.map(label)).toEqual(["E4", "G4", "C5", "E5", "G5", "C6", "F4*", "B4*"]);
    // Chord tones first (by distance to the Lead), then generated NCT candidates (by distance to the Lead).
    expect(ordered.slice(0, 6).every((entry) => entry.kind === "CHORD_TONE")).toBe(true);
  });

  it("enumerates generic 3rd and 6th NCT candidates of a Source-NCT Lead on the correct side", () => {
    expect(positions({ lead: "D4", chord: "C" }, "upper", "simple")).toEqual(["F4*", "B4*"]);
    expect(positions({ lead: "D4", chord: "C" }, "lower", "simple")).toEqual(["B3*", "F3*"]);
  });

  it("spells the NCT from the key signature (flat key, natural minor)", () => {
    const eFlat: KeySignature = { tonic: { step: "E", alter: -1 }, mode: "major" };
    // Eb major: Ab (3 semitones above F4) and D natural (9 semitones above F4).
    expect(positions({ lead: "F4", chord: "Eb", key: eFlat }, "upper", "standard")).toEqual(["Ab4*", "D5*"]);
    const aMinor: KeySignature = { tonic: { step: "A", alter: 0 }, mode: "minor" };
    // A natural minor: D (3rd above B4) and G natural (6th above B4).
    expect(positions({ lead: "B4", chord: "Am", key: aMinor }, "upper", "standard")).toEqual(["D5*", "G5*"]);
    expect(keyDiatonicAlters(eFlat)).toEqual({ E: -1, F: 0, G: 0, A: -1, B: -1, C: 0, D: 0 });
    expect(keyDiatonicAlters(aMinor)).toEqual({ A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0 });
  });

  it("excludes generated tones that equal a chord tone pitch class or share a chord tone letter", () => {
    const dMajor: KeySignature = { tonic: { step: "D", alter: 0 }, mode: "major" };
    // Example 3: Lead F#4 over A7 below: the 6th below is A3, a chord tone, so only the 3rd D4 remains.
    expect(positions({ lead: "F#4", chord: "A7", key: dMajor }, "lower", "standard")).toEqual(["D4*"]);
    // Colour parallel over E7 with Lead B4 (a chord tone): the 3rd D5 is a chord tone; the 6th G5 clashes with G#.
    expect(positions({ lead: "B4", chord: "E7", offset: 1 }, "upper", "full")).toEqual([]);
  });

  it("allows chromatic Leads and keeps only major or minor 3rds and 6ths", () => {
    expect(positions({ lead: "G#4", chord: "F" }, "upper", "standard")).toEqual(["B4*", "E5*"]);
    // Db4 in C: the 3rd above is F4 (4 semitones); the 6th above is B natural, ten semitones away (an augmented 6th).
    expect(positions({ lead: "Db4", chord: "C" }, "upper", "standard")).toEqual(["F4*"]);
  });

  it("drops candidates outside the performer's hard range", () => {
    expect(positions({ lead: "D4", chord: "C" }, "upper", "simple", "inner", performer(["D4", "E4"]))).toEqual([]);
    expect(positions({ lead: "D4", chord: "C" }, "upper", "simple", "inner", performer(["D4", "F4"]))).toEqual(["F4*"]);
  });

  it("requires a decision of at most one pulse that is neither first nor last of its run and has no chord-tone lock", () => {
    expect(positions({ lead: "D4", chord: "C", beats: [3, 2] }, "upper", "simple")).toEqual([]);
    expect(positions({ lead: "D4", chord: "C", beats: 2 }, "upper", "simple")).toEqual([]);
    expect(positions({ lead: "D4", chord: "C" }, "upper", "simple", "first")).toEqual([]);
    expect(positions({ lead: "D4", chord: "C" }, "upper", "simple", "last")).toEqual([]);
    const lock: ChordToneSpec = { degree: 3, alteration: 0, role: "third", origin: "quality" };
    expect(positions({ lead: "D4", chord: "C", anchorToneLock: lock }, "upper", "simple")).toEqual([]);
  });

  it("offers colour-parallel candidates only in the full preset, over a chord-tone Lead on a weak onset", () => {
    // Lead G4 (chord tone of C) a half beat long on a weak onset: the 3rd above is B4, the 6th above E5 is a chord tone.
    const weakHalf: DecisionSpec = { lead: "G4", chord: "C", offset: 1, beats: [1, 2] };
    expect(positions(weakHalf, "upper", "full")).toEqual(["B4*"]);
    expect(positions(weakHalf, "upper", "standard")).toEqual([]);
    expect(positions(weakHalf, "upper", "simple")).toEqual([]);
    expect(positions({ ...weakHalf, offset: 2 }, "upper", "full")).toEqual([]); // strong onset
    expect(positions({ ...weakHalf, offset: 0 }, "upper", "full")).toEqual([]);
    const colour = nctCandidates(decision(weakHalf), "upper", WIDE, "inner", config, "full");
    expect(colour.map((entry) => [entry.kind, entry.nct])).toEqual([["COLOUR_PARALLEL_NCT", { vocabulary: "colour-parallel", leadIntervalClass: 3 }]]);
    // Lead-parallel candidates exist in every preset.
    for (const preset of ["simple", "standard", "full"] as const) {
      expect(positions({ lead: "D4", chord: "C" }, "upper", preset), preset).toEqual(["F4*", "B4*"]);
    }
  });

  it("enumerates Source chord tones with strict placement, spelling exclusions, and all octaves in the hard range", () => {
    const upper = chordToneCandidates(decision({ lead: "C4", chord: "C" }), "upper", performer(["D4", "C6"])).map(label);
    expect(new Set(upper)).toEqual(new Set(["E4", "G4", "C5", "E5", "G5", "C6"]));
    const lower = chordToneCandidates(decision({ lead: "C4", chord: "C" }), "lower", performer(["C2", "B3"])).map(label);
    expect(new Set(lower)).toEqual(new Set(["G3", "E3", "C3", "G2", "E2", "C2"]));
    // C## (#9) has no spellable #9 within double accidentals: it is excluded, not approximated.
    const exotic = chordOf("C##(#9)");
    expect(sourceToneSpellingExclusionCount(exotic)).toBeGreaterThan(0);
    expect(sourceToneSpellingExclusionCount(chordOf("C"))).toBe(0);
  });

  it("keeps the frozen Source chord semantics: no restored 3rd, no slash bass, exact extensions, honest exclusions", () => {
    const names = (symbol: string, lead: string, role: VocalPlacementRole, range: PerformerProfile) =>
      [...new Set(chordToneCandidates(decision({ lead, chord: symbol }), role, range).map((entry) => name(entry.pitch).replace(/\d+$/u, "")))].sort();
    const wide = performer(["C3", "C7"]);
    // sus4 / omitted third: the 3rd is never restored.
    expect(names("Ebsus4", "C4", "upper", wide)).toEqual(["Ab", "Bb", "Eb"]);
    expect(names("Cno3", "C4", "upper", wide)).toEqual(["C", "G"]);
    // Slash bass is not a vocal tone: C/Bb offers C, E, G only.
    expect(names("C/Bb", "C3", "upper", wide)).toEqual(["C", "E", "G"]);
    // Extensions and additions are exact Source tones.
    expect(names("Cadd9", "C3", "upper", wide)).toEqual(["C", "D", "E", "G"]);
    expect(names("C7b9", "C3", "upper", wide)).toEqual(["Bb", "C", "Db", "E", "G"]);
    // Accidental roots keep their root-relative spelling.
    expect(names("Ebm", "C3", "upper", wide)).toEqual(["Bb", "Eb", "Gb"]);
    // An unrepresentable altered tone is excluded while its siblings remain (B#7#9: the #9 would need a triple accidental).
    const sharpNine = chordOf("B#7#9");
    expect(sourceToneSpellingExclusionCount(sharpNine)).toBe(1);
    expect(chordToneCandidates({ lead: P("C4"), leadMidi: 60, chord: sharpNine }, "upper", performer(["C#4", "C6"])).length).toBeGreaterThan(0);
    expect(chordToneCandidates({ lead: P("C4"), leadMidi: 60, chord: sharpNine }, "upper", performer(["C#4", "C6"]))
      .every((entry) => entry.tone?.degree !== 9)).toBe(true);
    // Every Source tone unrepresentable: no candidate at all, and the exclusion is reported as rest evidence.
    const hopeless: ParsedChord = { root: { step: "C", alter: 2 }, tones: [{ degree: 1, alteration: 2, role: "root", origin: "alteration" }], omissions: [], canonicalSymbol: "trace-only" };
    expect(chordToneCandidates({ lead: P("C4"), leadMidi: 60, chord: hopeless }, "upper", performer(["C4", "C6"]))).toEqual([]);
    expect(reachability([{ eligible: true, lead: P("C4"), chord: hopeless }], "upper", performer(["C4", "C6"]), profiles.standard.hardMaxLeapSemitones))
      .toEqual([{ state: "rest", evidence: { continuityState: "initial", sourceToneSpellingExclusionCount: 1 } }]);
    expect(parseChord("N.C.")).toEqual({ status: "no-chord", sourceText: "N.C." });
  });

  it("is invariant to the input order of the chord tones and of the unordered candidates", () => {
    const d = decision({ lead: "D4", chord: "Am7" });
    const shuffled = decision({ lead: "D4", chord: "Am7", shuffleTones: true });
    const performerRange = performer(["C3", "C6"]);
    const candidates = [
      ...chordToneCandidates(d, "upper", performerRange),
      ...nctCandidates({ ...d, shortEnough: true }, "upper", performerRange, "inner", config, "full"),
    ];
    const reference = orderCandidates(candidates, d.leadMidi, config);
    expect(orderCandidates([...candidates].reverse(), d.leadMidi, config)).toEqual(reference);
    const random = lcg(7);
    for (let round = 0; round < 20; round += 1) {
      const copy = [...candidates];
      for (let index = copy.length - 1; index > 0; index -= 1) {
        const other = random(index + 1);
        [copy[index], copy[other]] = [copy[other], copy[index]];
      }
      expect(orderCandidates(copy, d.leadMidi, config)).toEqual(reference);
    }
    expect(orderCandidates([
      ...chordToneCandidates(shuffled, "upper", performerRange),
      ...nctCandidates({ ...shuffled, shortEnough: true }, "upper", performerRange, "inner", config, "full"),
    ], d.leadMidi, config)).toEqual(reference);
  });

  it("de-duplicates identical candidates", () => {
    const d = decision({ lead: "C4", chord: "C" });
    const once = chordToneCandidates(d, "upper", performer(["D4", "C6"]));
    expect(orderCandidates([...once, ...once], d.leadMidi, config)).toEqual(orderCandidates(once, d.leadMidi, config));
  });

  it("classifies a generated NCT as passing or neighbour with its direction", () => {
    expect(classifyNct(64, 65, 67)).toEqual({ kind: "passing", direction: "up" });
    expect(classifyNct(67, 65, 64)).toEqual({ kind: "passing", direction: "down" });
    expect(classifyNct(64, 65, 64)).toEqual({ kind: "neighbor", direction: "up" });
    expect(classifyNct(67, 65, 67)).toEqual({ kind: "neighbor", direction: "down" });
  });

  it("uses diatonic indices and generic intervals independent of accidentals and octaves", () => {
    expect(diatonicIndex(P("C4"))).toBe(28);
    expect(genericIntervalClass(P("F#4"), P("D4"))).toBe(3);
    expect(genericIntervalClass(P("D5"), P("F#4"))).toBe(6);
    expect(genericIntervalClass(P("C5"), P("C4"))).toBe(1);
    expect(genericIntervalClass(P("E5"), P("C4"))).toBe(3);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 6-8. DP correctness, determinism, restricted-grid theorem (abstract lattices)

interface RandomGrid {
  readonly ords: number[][];
  readonly node: number[][];
  /** transition[layer][index][nextIndex] */
  readonly transition: (number | undefined)[][][];
  readonly entry: number[][];
}

function randomGrid(next: (limit: number) => number): RandomGrid {
  const layerCount = 2 + next(5);
  const ords: number[][] = [];
  const node: number[][] = [];
  for (let layer = 0; layer < layerCount; layer += 1) {
    const size = 1 + next(6);
    let ord = next(3);
    const layerOrds: number[] = [];
    for (let index = 0; index < size; index += 1) {
      layerOrds.push(ord);
      ord += 1 + next(3);
    }
    ords.push(layerOrds);
    node.push(layerOrds.map(() => next(3)));
  }
  const transition = ords.slice(0, -1).map((layer, layerIndex) => layer.map(() => ords[layerIndex + 1].map(() => next(4) === 0 ? undefined : next(3))));
  const entry = [ords[0].map(() => next(3))];
  return { ords, node, transition, entry };
}

function problemOf(grid: RandomGrid, order?: readonly (readonly number[])[]): LayeredDpProblem {
  // `order` permutes each layer: position -> original index.
  const map = (layer: number, index: number): number => order ? order[layer][index] : index;
  return {
    ords: grid.ords.map((layer, layerIndex) => layer.map((_, index) => grid.ords[layerIndex][map(layerIndex, index)])),
    nodeCost: (layer, index) => grid.node[layer][map(layer, index)],
    transitionCost: (layer, index, nextIndex) => grid.transition[layer][map(layer, index)][map(layer + 1, nextIndex)],
    entryCost: (index) => grid.entry[0][map(0, index)],
  };
}

function bruteForce(grid: RandomGrid): { readonly picks: readonly number[]; readonly cost: number; readonly optimaCount: number } | undefined {
  let best: { picks: number[]; cost: number; optimaCount: number } | undefined;
  const lexicographicallySmaller = (left: readonly number[], right: readonly number[]): boolean => {
    for (let layer = 0; layer < left.length; layer += 1) {
      const a = grid.ords[layer][left[layer]];
      const b = grid.ords[layer][right[layer]];
      if (a !== b) return a < b;
    }
    return false;
  };
  const visit = (picks: number[], cost: number): void => {
    const layer = picks.length;
    if (layer === grid.ords.length) {
      if (best === undefined || cost < best.cost) best = { picks: [...picks], cost, optimaCount: 1 };
      else if (cost === best.cost) {
        best.optimaCount += 1;
        if (lexicographicallySmaller(picks, best.picks)) best.picks = [...picks];
      }
      return;
    }
    grid.ords[layer].forEach((_, index) => {
      let added = grid.node[layer][index];
      if (layer === 0) added += grid.entry[0][index];
      else {
        const transition = grid.transition[layer - 1][picks[layer - 1]][index];
        if (transition === undefined) return;
        added += transition;
      }
      picks.push(index);
      visit(picks, cost + added);
      picks.pop();
    });
  };
  visit([], 0);
  return best;
}

describe("backward DP over random lattices (design §10.2 items 6-8)", () => {
  it("matches a brute-force enumeration of (cost, ordinal sequence) on 500 pseudo-random grids", () => {
    const next = lcg(20260701);
    let feasible = 0;
    let infeasible = 0;
    let tied = 0;
    for (let round = 0; round < 500; round += 1) {
      const grid = randomGrid(next);
      const expected = bruteForce(grid);
      const actual = solveLayeredDp(problemOf(grid));
      if (expected === undefined) {
        expect(actual, `grid ${round}`).toBeUndefined();
        infeasible += 1;
        continue;
      }
      feasible += 1;
      expect(actual, `grid ${round}`).toBeDefined();
      expect(actual?.path, `grid ${round}`).toEqual(expected.picks);
      expect(actual?.cost, `grid ${round}`).toBe(expected.cost);
      if (expected.optimaCount > 1) tied += 1;
    }
    expect(feasible).toBeGreaterThan(300);
    expect(infeasible).toBeGreaterThan(0);
    // The tie-break is only exercised when several paths attain the optimum.
    expect(tied).toBeGreaterThan(100);
  });

  it("exercises equal-cost ties on a hand-made lattice", () => {
    // Two equal-cost paths: the one that starts with the smaller ordinal wins; ordinals, not array positions, decide.
    const problem: LayeredDpProblem = {
      ords: [[5, 2], [9, 4]],
      nodeCost: () => 1,
      transitionCost: () => 0,
      entryCost: () => 0,
    };
    expect(solveLayeredDp(problem)?.path).toEqual([1, 1]); // ordinal 2 then ordinal 4
    const shortcut: LayeredDpProblem = { ...problem, transitionCost: (_, index, nextIndex) => index === 0 && nextIndex === 0 ? 0 : 1 };
    expect(solveLayeredDp(shortcut)?.cost).toBe(2);
    expect(solveLayeredDp(shortcut)?.path).toEqual([0, 0]); // cheaper despite the larger starting ordinal
  });

  it("returns the same path when the candidate arrays of a lattice are reordered", () => {
    const next = lcg(424242);
    for (let round = 0; round < 200; round += 1) {
      const grid = randomGrid(next);
      const reference = solveLayeredDp(problemOf(grid));
      // Reverse every layer and also apply a pseudo-random permutation.
      const orders = grid.ords.map((layer) => {
        const permutation = layer.map((_, index) => index);
        for (let index = permutation.length - 1; index > 0; index -= 1) {
          const other = next(index + 1);
          [permutation[index], permutation[other]] = [permutation[other], permutation[index]];
        }
        return permutation;
      });
      const shuffled = solveLayeredDp(problemOf(grid, orders));
      expect(shuffled === undefined, `grid ${round}`).toBe(reference === undefined);
      if (reference && shuffled) {
        expect(shuffled.cost).toBe(reference.cost);
        expect(shuffled.path.map((position, layer) => orders[layer][position])).toEqual(reference.path);
      }
    }
  });

  it("returns the same path on a grid restricted to the optimal path, with the original ordinals kept (§2.7.4)", () => {
    const next = lcg(99);
    let checked = 0;
    for (let round = 0; round < 500; round += 1) {
      const grid = randomGrid(next);
      const optimum = solveLayeredDp(problemOf(grid));
      if (optimum === undefined) continue;
      checked += 1;
      // Keep the optimal node of every layer plus a pseudo-random subset of the others.
      const kept = grid.ords.map((layer, layerIndex) => layer.map((_, index) => index).filter((index) => index === optimum.path[layerIndex] || next(2) === 0));
      const restricted: LayeredDpProblem = {
        ords: kept.map((indices, layerIndex) => indices.map((index) => grid.ords[layerIndex][index])),
        nodeCost: (layer, index) => grid.node[layer][kept[layer][index]],
        transitionCost: (layer, index, nextIndex) => grid.transition[layer][kept[layer][index]][kept[layer + 1][nextIndex]],
        entryCost: (index) => grid.entry[0][kept[0][index]],
      };
      const result = solveLayeredDp(restricted);
      expect(result, `grid ${round}`).toBeDefined();
      expect(result?.cost).toBe(optimum.cost);
      expect(result?.path.map((position, layer) => kept[layer][position]), `grid ${round}`).toEqual(optimum.path);
    }
    expect(checked).toBeGreaterThan(300);
  });

  it("rejects an empty run and keeps every cost a non-negative safe integer", () => {
    expect(() => solveLayeredDp({ ords: [], nodeCost: () => 0, transitionCost: () => 0, entryCost: () => 0 })).toThrow("PHRASE_PLANNER_EMPTY_RUN");
    expect(() => solveLayeredDp({ ords: [[0]], nodeCost: () => 1.5, transitionCost: () => 0, entryCost: () => 0 })).toThrow("PHRASE_PLANNER_COST_INVALID");
    expect(() => solveLayeredDp({ ords: [[0]], nodeCost: () => -1, transitionCost: () => 0, entryCost: () => 0 })).toThrow("PHRASE_PLANNER_COST_INVALID");
    expect(() => solveLayeredDp({ ords: [[0]], nodeCost: () => Number.MAX_SAFE_INTEGER + 1, transitionCost: () => 0, entryCost: () => 0 })).toThrow("PHRASE_PLANNER_COST_INVALID");
    expect(() => planRun(run({ decisions: [] }))).toThrow("PHRASE_PLANNER_EMPTY_RUN");
    expect(() => planRun(run({ decisions: [decision({ lead: "C4", chord: "C" })], primary: [] }))).toThrow("PHRASE_PLANNER_PRIMARY_LENGTH");
    expect(() => planRun(run({ decisions: [decision({ lead: "C4", chord: "C" })], restrict: [] }))).toThrow("PHRASE_PLANNER_RESTRICT_LENGTH");
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 9. Worked examples

describe("worked examples (design §2.11)", () => {
  it("example 1: lead-NCT passing (simple, upper D4-C6)", () => {
    const plan = planned(run({
      preset: "simple",
      performer: performer(["D4", "C6"]),
      finalIndex: 2,
      decisions: [
        decision({ lead: "C4", chord: "C", offset: 0 }),
        decision({ lead: "D4", chord: "C", offset: 1 }),
        decision({ lead: "E4", chord: "C", offset: 2, beats: 2 }),
      ],
    }));
    expect(pathNames(plan)).toEqual(["E4", "F4*", "G4"]);
    expect(plan.cost).toBe(1);
    expect(plan.entryCost).toBe(0);
    expect(plan.nodeCosts).toEqual([0, 1, 0]);
    expect(plan.transitionCosts).toEqual([0, 0]);
    const [d0, d1, d2] = [0, 1, 2].map((layer) => layerTable(plan, layer));
    expect(Object.fromEntries(Object.entries(d0).map(([key, value]) => [key, value.node]))).toEqual({ E4: 0, G4: 15, C5: 27, E5: 9, G5: 24, C6: 30 });
    expect(Object.fromEntries(Object.entries(d1).map(([key, value]) => [key, value.node]))).toEqual({
      E4: 18, G4: 10, C5: 22, E5: 24, G5: 16, C6: 24, "F4*": 1, "B4*": 1,
    });
    expect(Object.fromEntries(Object.entries(d2).map(([key, value]) => [key, value.node]))).toEqual({ G4: 0, C5: 0, E5: 40, G5: 12, C6: 12 });
    expect(Object.fromEntries(Object.entries(d2).map(([key, value]) => [key, value.J]))).toEqual({ G4: 0, C5: 0, E5: 40, G5: 12, C6: 12 });
    expect(d1["F4*"].J).toBe(1);
    expect(d1["B4*"].J).toBe(1);
    expect(d1.G4.J).toBe(11);
    expect(d0.E4.J).toBe(1);
    expect(d0.G4.J).toBe(16);
    // The legacy v1.0.1 output E4 E4 G4 (M2 clash with the Lead on beat 2) costs 18 + 1 more.
    expect(d1.E4.node).toBe(18);
  });

  it("example 2: held syllable across a chord change (simple, upper D4-C6)", () => {
    const plan = planned(run({
      preset: "simple",
      performer: performer(["D4", "C6"]),
      finalIndex: 1,
      decisions: [
        decision({ lead: "C4", chord: "C", offset: 0, beats: 2 }),
        decision({ lead: "C4", chord: "D", offset: 2, beats: 2 }),
      ],
    }));
    expect(pathNames(plan)).toEqual(["E4", "A4"]);
    expect(plan.cost).toBe(16);
    const [d0, d1] = [0, 1].map((layer) => layerTable(plan, layer));
    expect(Object.fromEntries(Object.entries(d0).map(([key, value]) => [key, value.node]))).toEqual({ E4: 0, G4: 20, C5: 36, E5: 12, G5: 32, C6: 40 });
    expect(Object.fromEntries(Object.entries(d1).map(([key, value]) => [key, value.node]))).toEqual({ D4: 40, "F#4": 24, A4: 0, D5: 52, "F#5": 36, A5: 12 });
    expect(d0.E4.J).toBe(16);
    expect(d0.G4.J).toBe(20);
    const input = run({
      preset: "simple", performer: performer(["D4", "C6"]), finalIndex: 1,
      decisions: [decision({ lead: "C4", chord: "C", offset: 0, beats: 2 }), decision({ lead: "C4", chord: "D", offset: 2, beats: 2 })],
    });
    const [layer0, layer1] = runCandidateLayers(input);
    const byName = (layer: readonly PlannerCandidate[], text: string) => layer.find((entry) => label(entry) === text) as PlannerCandidate;
    expect(transitionCost(input, 0, byName(layer0, "E4"), byName(layer1, "A4"))).toBe(16); // 8 + knee 2 + final approach 6
    expect(transitionCost(input, 0, byName(layer0, "E4"), byName(layer1, "F#4"))).toBe(0);
    expect(transitionCost(input, 0, byName(layer0, "E4"), byName(layer1, "A5"))).toBeUndefined(); // 17 semitones
  });

  describe("example 3: phrase end (leaps-D, alto1, standard, lower)", () => {
    const dMajor: KeySignature = { tonic: { step: "D", alter: 0 }, mode: "major" };
    const alto = performer(["F3", "D5"], ["A3", "C5"]);
    const decisions = () => [
      decision({ lead: "A4", chord: "A7", offset: 0, key: dMajor }),
      decision({ lead: "F#4", chord: "A7", offset: 1, key: dMajor }),
      decision({ lead: "E4", chord: "A7", offset: 2, beats: 2, key: dMajor }),
      decision({ lead: "D4", chord: "D", offset: 0, beats: 4, key: dMajor }),
    ];

    it("chooses a third-based cadence with the phrase-final cost", () => {
      const plan = planned(run({ role: "lower", performer: alto, finalIndex: 3, decisions: decisions() }));
      expect(pathNames(plan)).toEqual(["C#4", "A3", "G3", "F#3"]);
      const [d22, d23, d24, d25] = [0, 1, 2, 3].map((layer) => layerTable(plan, layer));
      expect(Object.fromEntries(Object.entries(d22).map(([key, value]) => [key, value.node]))).toEqual({ G4: 27, E4: 15, "C#4": 0, A3: 27, G3: 45 });
      expect(Object.fromEntries(Object.entries(d23).map(([key, value]) => [key, value.node]))).toEqual({ E4: 18, "C#4": 10, A3: 0, G3: 36, "D4*": 1 });
      expect(Object.fromEntries(Object.entries(d24).map(([key, value]) => [key, value.node]))).toEqual({ "C#4": 0, A3: 20, G3: 12 });
      expect(Object.fromEntries(Object.entries(d25).map(([key, value]) => [key, value.node]))).toEqual({ A3: 24, "F#3": 12 });
      expect(d25.A3.J).toBe(24);
      expect(d25["F#3"].J).toBe(12);
      expect(d24["C#4"].J).toBe(32);
      expect(d24.G3.J).toBe(24);
      expect(d23.A3.J).toBe(24);
      expect(d23["D4*"].J).toBe(33);
      expect(d22["C#4"].J).toBe(28);
      expect(plan.cost).toBe(28);
    });

    it("chooses the hollow P4 ending without the phrase-final cost", () => {
      const plan = planned(run({ role: "lower", performer: alto, decisions: decisions() }));
      expect(pathNames(plan)).toEqual(["C#4", "D4*", "C#4", "A3"]);
      expect(layerTable(plan, 0)["C#4"].J).toBe(27);
    });
  });

  describe("example 4: pair conditioning (standard)", () => {
    const upperRange = performer(["D4", "C6"]);
    const lowerRange = performer(["C2", "B3"]);
    const leads = () => [
      decision({ lead: "C4", chord: "C", offset: 0 }),
      decision({ lead: "D4", chord: "C", offset: 1 }),
      decision({ lead: "E4", chord: "C", offset: 2 }),
      decision({ lead: "G4", chord: "C", offset: 3 }),
    ];

    it("plans the upper voice standalone and the lower voice conditioned on it", () => {
      const upper = planned(run({ role: "upper", performer: upperRange, finalIndex: 3, decisions: leads() }));
      expect(pathNames(upper)).toEqual(["E4", "F4*", "G4", "C5"]);
      expect(upper.cost).toBe(29);
      const standalone = planned(run({ role: "lower", performer: lowerRange, finalIndex: 3, decisions: leads() }));
      expect(pathNames(standalone)).toEqual(["E3", "F3*", "G3", "E3"]);
      expect(standalone.cost).toBe(12);

      const upperMidi = upper.path.map((entry) => entry.midi);
      const conditioned = planned(run({ role: "lower", performer: lowerRange, finalIndex: 3, primary: upperMidi, decisions: leads() }));
      expect(pathNames(conditioned)).toEqual(["G3", "G3", "G3", "E3"]);
      expect(conditioned.cost).toBe(59);
      const tables = [0, 1, 2, 3].map((layer) => layerTable(conditioned, layer));
      const nodes = (layer: number) => Object.fromEntries(Object.entries(tables[layer]).map(([key, value]) => [key, value.node]));
      expect(nodes(0)).toEqual({ G3: 15, E3: 15, C3: 27, G2: 33, E2: 33, C2: 39 });
      expect(nodes(1)).toEqual({ G3: 10, E3: 34, C3: 24, G2: 22, E2: 42, C2: 30, "F3*": 11, "B3*": expect.any(Number) });
      expect(tables[1]["B3*"].J).toBeNull(); // no chord tone a diatonic step away: the node has no legal completion
      expect(nodes(2)).toEqual({ G3: 15, E3: 27, C3: 9, G2: 33, E2: 39, C2: 18 });
      expect(nodes(3)).toEqual({ G3: 22, E3: 12, C3: 36, G2: 30, E2: 12, C2: 36 });
      expect(tables[2].G3.J).toBe(32);
      expect(tables[2].C3.J).toBe(27);
      expect(tables[1].G3.J).toBe(43);
      expect(tables[0].G3.J).toBe(59);
      expect(tables[0].E3.J).toBe(63);

      // The standalone line, valued under the same conditioning, is worse: node 53 + two parallel octaves + the final entry.
      const standaloneInput = run({ role: "lower", performer: lowerRange, finalIndex: 3, primary: upperMidi, decisions: leads() });
      const nodeSum = standalone.path.reduce((sum, entry, layer) => sum + nodeCost(standaloneInput, layer, entry), 0);
      const transitionSum = standalone.path.slice(1).reduce((sum, entry, layer) => sum + (transitionCost(standaloneInput, layer, standalone.path[layer], entry) ?? Infinity), 0);
      expect(nodeSum + transitionSum).toBe(86);

      // Resulting vertical combinations: lead, upper, lower have three distinct pitch classes in 3 of 4 chords.
      const lead = [60, 62, 64, 67];
      const distinct = lead.map((midi, layer) => new Set([midi % 12, upperMidi[layer] % 12, conditioned.path[layer].midi % 12]).size);
      expect(distinct).toEqual([3, 3, 2, 3]);
    });

    it("keeps the conditioned line a legal marginal line: the run feasible set is unchanged by conditioning", () => {
      const plain = planRun(run({ role: "lower", performer: lowerRange, finalIndex: 3, decisions: leads() }));
      const conditioned = planRun(run({ role: "lower", performer: lowerRange, finalIndex: 3, primary: [64, 65, 67, 72], decisions: leads() }));
      expect(plain).not.toBe("infeasible");
      expect(conditioned).not.toBe("infeasible");
      const layers = (primary?: readonly (number | null)[]) => runCandidateLayers(run({ role: "lower", performer: lowerRange, decisions: leads(), ...(primary ? { primary } : {}) }));
      expect(layers([64, 65, 67, 72]).map((layer) => layer.map((entry) => entry.ord))).toEqual(layers().map((layer) => layer.map((entry) => entry.ord)));
    });
  });

  describe("example 5: a real reachability dead end (simple, upper E4-D5)", () => {
    const upperRange = performer(["E4", "D5"]);
    const decisions = (): ReachabilityDecision[] => [
      { eligible: true, lead: P("D4"), chord: chordOf("Eno3no5") },
      { eligible: true, lead: P("B4"), chord: chordOf("Cno3no5") },
      { eligible: true, lead: P("C4"), chord: chordOf("C") },
    ];

    it("rests when no chord tone is reachable by a legal leap, then re-enters", () => {
      const outcomes = reachability(decisions(), "upper", upperRange, profiles.simple.hardMaxLeapSemitones);
      expect(outcomes).toEqual([
        { state: "note" },
        { state: "rest", evidence: { continuityState: "continuous", sourceToneSpellingExclusionCount: 0 } },
        { state: "note" },
      ]);
    });
  });

  it("the v1.0.1 greedy dead-end input plans through G4 C5 G4 without a rest (simple, upper E4-C5)", () => {
    const upperRange = performer(["E4", "C5"]);
    const leadDecisions = [
      decision({ lead: "C4", chord: "C", offset: 0 }),
      decision({ lead: "B4", chord: "C", offset: 1 }),
      decision({ lead: "C4", chord: "C", offset: 2, beats: 2 }),
    ];
    const outcomes = reachability(
      leadDecisions.map((entry) => ({ eligible: true, lead: entry.lead, chord: entry.chord })),
      "upper", upperRange, profiles.simple.hardMaxLeapSemitones,
    );
    expect(outcomes).toEqual([{ state: "note" }, { state: "note" }, { state: "note" }]);
    const plan = planned(run({ preset: "simple", performer: upperRange, decisions: leadDecisions }));
    expect(pathNames(plan)).toEqual(["G4", "C5", "G4"]);
    expect(plan.nodeCosts[1]).toBe(26); // C5 is a minor second above the Lead B4: 13 * w
  });

  it("a phrase-final cadence picks the third of the final chord and breaks the G4/B4 tie by ordinal (D6, R6)", () => {
    const plan = planned(run({
      performer: performer(["D4", "C6"]),
      finalIndex: 3,
      decisions: [
        decision({ lead: "A4", chord: "F", offset: 0 }),
        decision({ lead: "F4", chord: "F", offset: 1 }),
        decision({ lead: "D4", chord: "G", offset: 2 }),
        decision({ lead: "C4", chord: "C", offset: 3 }),
      ],
    }));
    expect(pathNames(plan)).toEqual(["C5", "A4", "G4", "E4"]);
  });

  describe("colour-parallel candidate (full only), upper D4-C6, chord C, Lead E4(1) G4(1/2) A4(1/2) G4(2)", () => {
    const decisions = () => [
      decision({ lead: "E4", chord: "C", offset: 0 }),
      decision({ lead: "G4", chord: "C", offset: 1, beats: [1, 2] }),
      decision({ lead: "A4", chord: "C", offset: [3, 2], beats: [1, 2] }),
      decision({ lead: "G4", chord: "C", offset: 2, beats: 2 }),
    ];
    for (const preset of ["standard", "full"] as const) {
      it(`plans C5 E5 F5* E5 in ${preset} and offers the colour node B4 only in full`, () => {
        const plan = planned(run({ preset, performer: performer(["D4", "C6"]), finalIndex: 3, decisions: decisions() }));
        expect(pathNames(plan)).toEqual(["C5", "E5", "F5*", "E5"]);
        expect(plan.cost).toBe(5);
        const second = layerTable(plan, 1);
        if (preset === "full") expect(second["B4*"]?.node).toBe(3);
        else expect(second["B4*"]).toBeUndefined();
      });
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 8 (musical level). Restricted-grid theorem and ordinal retention; locks

describe("restricted lattices keep the original ordinals (design §2.7.4, §3.5)", () => {
  const dMajor: KeySignature = { tonic: { step: "D", alter: 0 }, mode: "major" };
  // Built lazily: decisions need the planner config, which is loaded in beforeAll.
  const scenarios: readonly { readonly name: string; readonly input: () => RunSpec }[] = [
    {
      name: "example 1", input: () => ({
        preset: "simple", performer: performer(["D4", "C6"]),
        decisions: [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "D4", chord: "C", offset: 1 }), decision({ lead: "E4", chord: "C", offset: 2, beats: 2 })],
      }),
    },
    {
      name: "example 3 (lower, final)", input: () => ({
        role: "lower", performer: performer(["F3", "D5"], ["A3", "C5"]), finalIndex: 3,
        decisions: [
          decision({ lead: "A4", chord: "A7", offset: 0, key: dMajor }), decision({ lead: "F#4", chord: "A7", offset: 1, key: dMajor }),
          decision({ lead: "E4", chord: "A7", offset: 2, beats: 2, key: dMajor }), decision({ lead: "D4", chord: "D", offset: 0, beats: 4, key: dMajor }),
        ],
      }),
    },
    {
      name: "colour (full)", input: () => ({
        preset: "full", performer: performer(["D4", "C6"]), finalIndex: 3,
        decisions: [
          decision({ lead: "E4", chord: "C", offset: 0 }), decision({ lead: "G4", chord: "C", offset: 1, beats: [1, 2] }),
          decision({ lead: "A4", chord: "C", offset: [3, 2], beats: [1, 2] }), decision({ lead: "G4", chord: "C", offset: 2, beats: 2 }),
        ],
      }),
    },
    {
      name: "conditioned lower", input: () => ({
        role: "lower", performer: performer(["C2", "B3"]), finalIndex: 3, primary: [64, 65, 67, 72],
        decisions: [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "D4", chord: "C", offset: 1 }), decision({ lead: "E4", chord: "C", offset: 2 }), decision({ lead: "G4", chord: "C", offset: 3 })],
      }),
    },
  ];

  for (const scenario of scenarios) {
    it(`re-derives the optimal path from a tone-restricted lattice: ${scenario.name}`, () => {
      const input = scenario.input();
      const base = planned(run(input));
      // Restrict every decision to the chosen tone: every octave of the chord tone, or the unique generated NCT pitch.
      const restrict = base.path.map((chosen) => (entry: PlannerCandidate) => chosen.kind === "CHORD_TONE"
        ? entry.kind === "CHORD_TONE" && entry.toneOrdinal === chosen.toneOrdinal
        : entry.kind === chosen.kind && entry.midi === chosen.midi);
      const restricted = planned(run({ ...input, restrict }));
      expect(restricted.path.map((entry) => [entry.ord, entry.midi])).toEqual(base.path.map((entry) => [entry.ord, entry.midi]));
      expect(restricted.cost).toBe(base.cost);
      const layers = runCandidateLayers(run({ ...input, restrict }));
      const original = runCandidateLayers(run(input));
      layers.forEach((layer, index) => {
        expect(layer.length).toBeLessThan(original[index].length + 1);
        for (const entry of layer) {
          const twin = original[index].find((candidate) => candidate.ord === entry.ord);
          expect(twin, `layer ${index} ord ${entry.ord}`).toEqual(entry);
        }
      });
      // A pitch lock on the chosen pitch of any one decision cannot change the path.
      base.path.forEach((chosen, index) => {
        const locked = planned(run({ ...input, decisions: input.decisions.map((entry, position) => position === index ? { ...entry, pitchLock: chosen.pitch } : entry) }));
        expect(locked.path.map((entry) => entry.ord)).toEqual(base.path.map((entry) => entry.ord));
      });
    });
  }

  it("applies an anchor chord-tone lock as a restriction and removes the NCT candidates there", () => {
    const decisions = [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "D4", chord: "C", offset: 1 }), decision({ lead: "E4", chord: "C", offset: 2, beats: 2 })];
    const sol: ChordToneSpec = { degree: 5, alteration: 0, role: "fifth", origin: "quality" };
    const locked = planned(run({
      preset: "simple", performer: performer(["D4", "C6"]),
      decisions: decisions.map((entry, index) => index === 1 ? { ...entry, anchorToneLock: sol } : entry),
    }));
    expect(pathNames(locked)).toEqual(["E4", "G4", "G4"]);
    const [, middle] = runCandidateLayers(run({ preset: "simple", performer: performer(["D4", "C6"]), decisions: decisions.map((entry, index) => index === 1 ? { ...entry, anchorToneLock: sol } : entry) }));
    expect(middle.every((entry) => entry.kind === "CHORD_TONE" && entry.tone?.degree === 5)).toBe(true);
    // The unlocked lattice keeps the same ordinals for the surviving chord tones.
    const [, free] = runCandidateLayers(run({ preset: "simple", performer: performer(["D4", "C6"]), decisions }));
    for (const entry of middle) expect(free.find((candidate) => candidate.ord === entry.ord)).toEqual(entry);
  });

  it("reports an infeasible run for an unrealizable pitch lock", () => {
    const decisions = [decision({ lead: "C4", chord: "C", offset: 0 }), decision({ lead: "D4", chord: "C", offset: 1, pitchLock: "F#4" }), decision({ lead: "E4", chord: "C", offset: 2, beats: 2 })];
    expect(planRun(run({ preset: "simple", performer: performer(["D4", "C6"]), decisions }))).toBe("infeasible");
    // A pitch lock on the generated NCT pitch is realizable.
    const valid = planned(run({ preset: "simple", performer: performer(["D4", "C6"]), decisions: decisions.map((entry, index) => index === 1 ? decision({ lead: "D4", chord: "C", offset: 1, pitchLock: "F4" }) : entry) }));
    expect(pathNames(valid)).toEqual(["E4", "F4*", "G4"]);
  });

  it("reports an infeasible run when hard leaps leave no legal path", () => {
    // Example 5 as one run: E4 is the only candidate, then C5 is 8 semitones away (simple hard maximum: 7).
    const decisions = [decision({ lead: "D4", chord: "Eno3no5", offset: 0 }), decision({ lead: "B4", chord: "Cno3no5", offset: 1 })];
    expect(planRun(run({ preset: "simple", performer: performer(["E4", "D5"]), decisions }))).toBe("infeasible");
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Reachability (design §2.3, item 10)

describe("Activity forward reachability", () => {
  const eligible = (lead: string, chord: string, lock?: ReachabilityDecision["lock"]): ReachabilityDecision => ({
    eligible: true, lead: P(lead), chord: chordOf(chord), ...(lock ? { lock } : {}),
  });
  const upperRange = performer(["E4", "D5"]);
  const hardMax = () => profiles.simple.hardMaxLeapSemitones;

  it("rests on a static impossibility with initial or re-entry evidence", () => {
    // Hard range E4..E4: only E4 can sound, so a chord that offers no E4 is statically impossible.
    const outcomes = reachability([
      eligible("C4", "Gno3no5"), // G4 is outside the hard range: impossible before anything sounded
      eligible("C4", "C"), // E4
      { eligible: false }, // Lead rest: a rest without evidence
      eligible("C4", "Gno3no5"), // impossible again, after a sounding note and a rest
    ], "upper", performer(["E4", "E4"]), hardMax());
    expect(outcomes).toEqual([
      { state: "rest", evidence: { continuityState: "initial", sourceToneSpellingExclusionCount: 0 } },
      { state: "note" },
      { state: "rest" },
      { state: "rest", evidence: { continuityState: "reentry", sourceToneSpellingExclusionCount: 0 } },
    ]);
  });

  it("restarts the reachable set after a rest and does not apply a leap constraint across it", () => {
    const outcomes = reachability([
      eligible("D4", "Eno3no5"), // E4
      { eligible: false }, // Lead rest
      eligible("C4", "Cno3no5"), // C5 is 8 semitones from E4 but a rest intervenes
    ], "upper", upperRange, hardMax());
    expect(outcomes.map((entry) => entry.state)).toEqual(["note", "rest", "note"]);
    const dead = reachability([eligible("D4", "Eno3no5"), eligible("B4", "Cno3no5"), eligible("D4", "Eno3no5")], "upper", upperRange, hardMax());
    expect(dead[1]).toEqual({ state: "rest", evidence: { continuityState: "continuous", sourceToneSpellingExclusionCount: 0 } });
    expect(dead[2]).toEqual({ state: "note" });
  });

  it("treats an ActivityLock rest as a rest without evidence and an independent-note lock as a block", () => {
    const outcomes = reachability([
      eligible("D4", "C"), eligible("D4", "C", "rest"), eligible("D4", "C"),
    ], "upper", upperRange, hardMax());
    expect(outcomes).toEqual([{ state: "note" }, { state: "rest" }, { state: "note" }]);
    const blocked = reachability([
      eligible("D4", "Eno3no5"), eligible("B4", "Cno3no5", "independent-note"),
    ], "upper", upperRange, hardMax());
    expect(blocked[1]).toEqual({ state: "blocked", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" });
    // An independent-note lock on a decision that is reachable is simply a note.
    expect(reachability([eligible("D4", "C", "independent-note")], "upper", upperRange, hardMax())).toEqual([{ state: "note" }]);
  });

  it("counts Source chord tones without a representable spelling in the rest evidence", () => {
    const outcomes = reachability([eligible("C4", "C##(#9)")], "upper", performer(["E4", "E4"]), hardMax());
    expect(outcomes[0].state).toBe("rest");
    expect(outcomes[0].state === "rest" ? outcomes[0].evidence?.sourceToneSpellingExclusionCount : undefined).toBeGreaterThan(0);
  });

  it("agrees with the planner: every run of sounding decisions has a legal chord-tone-only path", () => {
    const next = lcg(31337);
    const leads = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];
    const chords = ["C", "F", "G", "Am", "G7", "Cno3no5", "Eno3no5", "Dsus4"];
    for (let round = 0; round < 60; round += 1) {
      const length = 2 + next(5);
      const specs = Array.from({ length }, () => ({ lead: leads[next(leads.length)], chord: chords[next(chords.length)] }));
      const outcomes = reachability(specs.map((spec) => eligible(spec.lead, spec.chord)), "upper", performer(["E4", "D5"]), hardMax());
      // Every maximal sounding run must be plannable without generated NCT candidates (§2.3 theorem).
      let start = 0;
      while (start < outcomes.length) {
        if (outcomes[start].state !== "note") { start += 1; continue; }
        let end = start;
        while (end + 1 < outcomes.length && outcomes[end + 1].state === "note") end += 1;
        const decisions = specs.slice(start, end + 1).map((spec, index) => decision({ lead: spec.lead, chord: spec.chord, offset: (start + index) % 4 }));
        const plan = planRun(run({ preset: "simple", performer: performer(["E4", "D5"]), decisions }));
        expect(plan, `round ${round} run ${start}-${end}`).not.toBe("infeasible");
        start = end + 1;
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Determinism and purity

describe("determinism and purity (design §10.5)", () => {
  it("returns identical plans on repeated calls and for reordered chord tones", () => {
    const build = (shuffleTones: boolean) => run({
      preset: "full", performer: performer(["D4", "C6"]), finalIndex: 3,
      decisions: [
        decision({ lead: "E4", chord: "C7", offset: 0, shuffleTones }), decision({ lead: "G4", chord: "C7", offset: 1, beats: [1, 2], shuffleTones }),
        decision({ lead: "A4", chord: "F", offset: [3, 2], beats: [1, 2], shuffleTones }), decision({ lead: "G4", chord: "C", offset: 2, beats: 2, shuffleTones }),
      ],
    });
    const reference = JSON.stringify(planRun(build(false)));
    for (let round = 0; round < 101; round += 1) expect(JSON.stringify(planRun(build(false)))).toBe(reference);
    expect(JSON.stringify(planRun(build(true)))).toBe(reference);
  });

  it("does not mutate its inputs", () => {
    const input = run({ preset: "full", performer: performer(["D4", "C6"]), decisions: [decision({ lead: "E4", chord: "C" }), decision({ lead: "G4", chord: "C", offset: 1, beats: [1, 2] }), decision({ lead: "A4", chord: "C", offset: [3, 2] })] });
    const before = JSON.stringify(input);
    planRun(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it("contains no clock, randomness, float rounding, or stage-wiring imports", async () => {
    const source = await readFile(join(process.cwd(), "src/grammar/phrase-planner.ts"), "utf8");
    expect(source).not.toMatch(/Math\.random|Date\.now|new Date|performance\.now|Math\.round|parseFloat|toFixed/u);
    expect(source).not.toMatch(/from "\.\/(lifecycle|solver|pipeline|validator)"/u);
    expect(source).not.toMatch(/\bfs\b|node:/u);
  });
});
