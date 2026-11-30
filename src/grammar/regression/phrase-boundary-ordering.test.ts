import { describe, expect, it } from "vitest";

import type { GeneratedVoiceEvent } from "../../domain/generation/model";
import { pitchMidiNumber } from "../../domain/pitch";
import { compareRanges, comparePositions, type MusicalRange } from "../../domain/time";
import {
  planWagActivity,
  planWagAnchor,
  planWagIntent,
  type WagLifecycleInput,
} from "../lifecycle";
import { assembleWagGeneration, type WagGenerationAssembly, type WagMarginalAdmission } from "../pipeline";
import { solveWagLocally } from "../solver";
import { validateWagAssembly, type WagAssemblyValidationReport } from "../validator";
import { buildRegressionInput } from "./build-input";
import type { RegressionConfig, RegressionSong, RegressionVoicing } from "./songs";

/**
 * Regression: the assembler ordered one-track candidates by `preferredLeapExcessSemitoneSum` and
 * `totalMotionSemitones` (WAG §19.2 items 6-7) summed over every pair of consecutive sounding decisions of a track,
 * including the move from the last note of one phrase to the first note of the next. The validator re-derives the
 * order counting only moves inside one phrase, because a canonical PhraseRegion boundary is a release/reentry
 * boundary for leap continuity (WAG §9.7, §13.1; no lock kind can sustain across it, §14.5). When two one-track
 * candidates had the same status and no pair existed, a leap across a phrase boundary could flip the order on the
 * assembler side only, and validation failed with `CANDIDATE_PROJECTION_INVALID / CANDIDATE_ORDER_MISMATCH`.
 */

const BOUNDARY_LEAP_SONG: RegressionSong = {
  name: "boundary-leap-C",
  key: { step: "C", alter: 0, mode: "major" },
  measures: ["E4:2 G4:2", "F4:2 A4:2", "C5:2 B4:2", "G4:2 A3:2"],
  chords: ["Em@0 Gno3no5@2", "F@0 Am@2", "F@0 G@2", "Gno3no5@0 F@2"],
  phrases: [[0, 2], [2, 4]],
};

const narrow = (low: string, high: string): RegressionVoicing => ({ low, high, comfortable: { low, high } });

const NARROW_PAIR: RegressionConfig = { id: "narrow-pair", ranges: [narrow("C#4", "Eb5"), narrow("Bb3", "G4")] };

interface Generated {
  readonly input: WagLifecycleInput;
  readonly assembly: WagGenerationAssembly;
  readonly validation: WagAssemblyValidationReport;
}

async function generate(input: WagLifecycleInput): Promise<Generated> {
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw new Error(`intent blocked: ${intent.diagnostics.map((entry) => entry.code).join(",")}`);
  const activity = await planWagActivity(input, intent.value);
  if (activity.status !== "complete") throw new Error(`activity blocked: ${activity.diagnostics.map((entry) => entry.code).join(",")}`);
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  if (anchor.status !== "complete") throw new Error(`anchor blocked: ${anchor.diagnostics.map((entry) => entry.code).join(",")}`);
  const solver = await solveWagLocally(input, intent.value, activity.value, anchor.value);
  if (solver.status !== "complete") throw new Error(`solver blocked: ${solver.diagnostics.map((entry) => entry.code).join(",")}`);
  const assembly = await assembleWagGeneration(input, intent.value, activity.value, anchor.value, solver.value);
  const validation = await validateWagAssembly(input, intent.value, activity.value, anchor.value, assembly.result);
  return { input, assembly, validation };
}

function candidateShape(assembly: WagGenerationAssembly): readonly string[] {
  return assembly.result.candidates.map((candidate) =>
    `${Object.keys(candidate.generatedEventsByTrack).join("+") || "lead-only"}:${candidate.candidateStatus}`);
}

function validationReasons(validation: WagAssemblyValidationReport): readonly string[] {
  return validation.diagnostics.map((entry) => `${entry.code}:${String(entry.details?.reason ?? "")}`);
}

function eventsOf(marginal: WagMarginalAdmission): readonly GeneratedVoiceEvent[] {
  return [...marginal.candidate!.generatedEventsByTrack[marginal.track.trackPlanId]].sort((left, right) => compareRanges(left.range, right.range));
}

/** The track's sounding MIDI number per event in time order (`r` = rest), phrases separated by `|`. */
function lineOf(input: WagLifecycleInput, marginal: WagMarginalAdmission): string {
  return input.source.phraseRegions.map((phrase) => eventsOf(marginal)
    .filter((event) => contains(phrase.range, event.range))
    .map((event) => event.kind === "note" ? String(pitchMidiNumber(event.pitch)) : "r")
    .join(" ")).join(" | ");
}

function contains(outer: MusicalRange, inner: MusicalRange): boolean {
  return comparePositions(outer.start, inner.start) <= 0 && comparePositions(inner.end, outer.end) <= 0;
}

interface MotionSums {
  readonly preferredLeapExcessSemitoneSum: number;
  readonly totalMotionSemitones: number;
}

/**
 * Test oracle for WAG §19.2 items 6-7, written from the candidate's events. A rest always resets continuity; with
 * `acrossPhrases = false` a phrase boundary resets it too (the contract rule); `true` is the pre-fix assembler rule.
 */
function motionSums(input: WagLifecycleInput, marginal: WagMarginalAdmission, acrossPhrases: boolean): MotionSums {
  const preferredMax = input.effectiveConfig.preferredMaxLeapSemitones;
  let previous: { readonly midi: number; readonly phraseId: string | undefined } | undefined;
  let preferredLeapExcessSemitoneSum = 0;
  let totalMotionSemitones = 0;
  for (const event of eventsOf(marginal)) {
    if (event.kind === "rest") {
      previous = undefined;
      continue;
    }
    const midi = pitchMidiNumber(event.pitch);
    const phraseId = input.source.phraseRegions.find((phrase) => contains(phrase.range, event.range))?.id;
    if (previous && (acrossPhrases || previous.phraseId === phraseId)) {
      const leap = Math.abs(midi - previous.midi);
      totalMotionSemitones += leap;
      preferredLeapExcessSemitoneSum += Math.max(0, leap - preferredMax);
    }
    previous = { midi, phraseId };
  }
  return { preferredLeapExcessSemitoneSum, totalMotionSemitones };
}

/** Sign of the WAG §19.2 comparison of two marginals when items 6-7 are computed with the given rule. */
function h1Order(input: WagLifecycleInput, left: WagMarginalAdmission, right: WagMarginalAdmission, acrossPhrases: boolean): number {
  const key = (marginal: WagMarginalAdmission): readonly number[] => {
    const motion = motionSums(input, marginal, acrossPhrases);
    return [
      marginal.candidateStatus === "complete" ? 0 : 1,
      marginal.metrics.localRestDurationBp,
      marginal.metrics.hardOnlyRangeDurationBp,
      marginal.metrics.preferredMissDurationBp,
      motion.preferredLeapExcessSemitoneSum,
      motion.totalMotionSemitones,
      marginal.metrics.leadProximityDurationBp,
      marginal.track.trackOrdinal,
    ];
  };
  const [leftKey, rightKey] = [key(left), key(right)];
  const index = leftKey.findIndex((value, position) => value !== rightKey[position]);
  return index < 0 ? 0 : Math.sign(leftKey[index] - rightKey[index]);
}

describe("one-track candidate order across a phrase boundary (WAG §9.7, §19.2, §24)", () => {
  it("orders two partial one-track candidates like the validator when a leap crosses a phrase boundary", async () => {
    // Reproducer: before the fix the assembler gave track:h2 totalMotionSemitones 7 (0 + 2 inside the phrases plus
    // the C4 -> F4 move of 5 across the boundary) against track:h1's 3, put track:h1 first, and the validator, which
    // counts h2 = 2, rejected the assembly with CANDIDATE_PROJECTION_INVALID / CANDIDATE_ORDER_MISMATCH.
    const input = await buildRegressionInput(BOUNDARY_LEAP_SONG, NARROW_PAIR, "standard");
    expect(input.source.phraseRegions).toHaveLength(2);

    const { assembly, validation } = await generate(input);

    expect(validationReasons(validation)).toEqual([]);
    expect(validation.valid).toBe(true);
    const [h1, h2] = ["track:h1", "track:h2"].map((id) => assembly.marginals.find((marginal) => marginal.track.trackPlanId === id)!);
    expect(lineOf(input, h1)).toBe("67 r 69 72 | r 74 r 65");
    expect(lineOf(input, h2)).toBe("59 r 60 60 | 65 67 r r");
    expect(motionSums(input, h2, true)).toEqual({ preferredLeapExcessSemitoneSum: 0, totalMotionSemitones: 7 });
    for (const marginal of [h1, h2]) {
      expect(marginal.candidateStatus).toBe("partial");
      expect(marginal.metrics).toMatchObject(motionSums(input, marginal, false));
    }
    expect([h1, h2].map((marginal) => ({
      localRestDurationBp: marginal.metrics.localRestDurationBp,
      totalMotionSemitones: marginal.metrics.totalMotionSemitones,
      maxLeapSemitones: marginal.metrics.maxLeapSemitones,
    }))).toEqual([
      { localRestDurationBp: 3750, totalMotionSemitones: 3, maxLeapSemitones: 3 },
      { localRestDurationBp: 3750, totalMotionSemitones: 2, maxLeapSemitones: 2 },
    ]);
    expect(assembly.marginals.map((marginal) => marginal.track.trackPlanId)).toEqual(["track:h2", "track:h1"]);
    expect(assembly.pairMetrics).toBeUndefined();
    expect(candidateShape(assembly)).toEqual(["track:h2:partial", "track:h1:partial", "lead-only:partial"]);
    expect(assembly.defaultCandidateId).toBe(assembly.result.candidates[0].id);
    // The persisted song-level FullSongMetrics.maxLeapSemitonesByTrack is not an ordering input and keeps its
    // existing rule (only a rest resets it), which src/integrity/candidate-evidence.ts re-derives the same way.
    expect(assembly.result.candidates[0].metrics.maxLeapSemitonesByTrack).toEqual({ "track:h2": 5 });
  });
});

/** mulberry32: a small deterministic PRNG, so the sweep is the same on every run and machine. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const PITCH_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;
const pitchName = (midi: number): string => `${PITCH_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

const SWEEP_SEED = 20261130;
const SWEEP_RUNS = 40;
/** E4, F4, G4, A4. */
const LEAD_BAND = [64, 65, 67, 69] as const;
const TRIADS = ["C", "Dm", "Em", "F", "G", "Am"] as const;
const SINGLE_TONE_CHORDS = ["Cno3no5", "Dno3no5", "Eno3no5", "Fno3no5", "Gno3no5", "Ano3no5"] as const;
const PHRASE_LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 1], [1, 2], [2, 3], [3, 4]],
  [[0, 1], [1, 2], [2, 3], [3, 4]],
  [[0, 2], [2, 4]],
  [[0, 1], [1, 3], [3, 4]],
];

interface SweepCase {
  readonly song: RegressionSong;
  readonly config: RegressionConfig;
}

/**
 * Inputs biased toward the failing shape: two tracks with narrow ranges (comfortable = hard, so the range bp tie),
 * several phrases, and single-tone chords. A single-tone chord on the Lead's own pitch class is out of reach for both
 * tracks (the Upper range stays below the Lead's upper octave and the Lower range above its lower octave), so both
 * rest at the same decisions, both candidates are partial, no pair is formed, and the motion fields decide the order.
 */
function sweepCases(): readonly SweepCase[] {
  const random = seededRandom(SWEEP_SEED);
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  return Array.from({ length: SWEEP_RUNS }, (_, run) => {
    const leads = Array.from({ length: 8 }, () => pick(LEAD_BAND));
    const chordFor = (lead: number): string => {
      const draw = random();
      if (draw < 0.3) return `${PITCH_NAMES[lead % 12]}no3no5`;
      return draw < 0.4 ? pick(SINGLE_TONE_CHORDS) : pick(TRIADS);
    };
    const measures = [0, 1, 2, 3].map((index) => `${pitchName(leads[2 * index])}:2 ${pitchName(leads[2 * index + 1])}:2`);
    const chords = [0, 1, 2, 3].map((index) => `${chordFor(leads[2 * index])}@0 ${chordFor(leads[2 * index + 1])}@2`);
    const phrases = pick(PHRASE_LAYOUTS);
    const upper = narrow(pitchName(63 + Math.floor(random() * 3)), pitchName(74 + Math.floor(random() * 2)));
    const lower = narrow(pitchName(53 + Math.floor(random() * 7)), pitchName(68 + Math.floor(random() * 2)));
    return {
      song: { name: `phrase-boundary-sweep-${run}`, key: { step: "C", alter: 0, mode: "major" }, measures, chords, phrases },
      config: { id: `sweep-${run}`, ranges: [upper, lower] },
    };
  });
}

function describeCase(sweepCase: SweepCase): string {
  const { song, config } = sweepCase;
  return `${song.name} measures=${JSON.stringify(song.measures)} chords=${JSON.stringify(song.chords)} phrases=${JSON.stringify(song.phrases)} ranges=${config.ranges.map((range) => `${range.low}-${range.high}`).join(",")}`;
}

describe("seeded sweep: assembler and validator agree on candidate order (WAG §19.2, §20.4, §24)", () => {
  it(`never ends in CANDIDATE_ORDER_MISMATCH over ${SWEEP_RUNS} seeded narrow-range multi-phrase inputs`, async () => {
    const orderMismatches: string[] = [];
    const boundarySensitive: string[] = [];
    for (const sweepCase of sweepCases()) {
      const { input, assembly, validation } = await generate(await buildRegressionInput(sweepCase.song, sweepCase.config, "standard"));
      if (validationReasons(validation).includes("CANDIDATE_PROJECTION_INVALID:CANDIDATE_ORDER_MISMATCH")) {
        orderMismatches.push(describeCase(sweepCase));
      }
      // A case distinguishes the two rules when the H1 order decides the candidate order (two one-track candidates,
      // no pair) and counting moves across phrase boundaries would flip that order.
      const [first, second] = assembly.marginals;
      if (assembly.marginals.length === 2 && !assembly.pairMetrics
        && h1Order(input, first, second, true) !== h1Order(input, first, second, false)) {
        boundarySensitive.push(sweepCase.song.name);
      }
    }
    expect(orderMismatches, `boundary-sensitive cases: ${boundarySensitive.join(", ")}`).toEqual([]);
    // The sweep stays meaningful: it holds inputs on which the pre-fix rule produced a different order.
    expect(boundarySensitive.length).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
