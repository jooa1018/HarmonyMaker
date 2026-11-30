import type { ChordToneSpec, ParsedChord } from "../domain/chord/model";
import type { ArrangementPresetId, EffectiveArrangementConfig } from "../domain/config";
import { compareFractions, equalFractions, fraction, multiplyFractions, type Fraction } from "../domain/fraction";
import type { GeneratedNctVocabulary } from "../domain/plans";
import type { PerformerProfile, VocalPlacementRole } from "../domain/performer";
import {
  containsPitch,
  pitchMidiNumber,
  type Alter,
  type KeySignature,
  type SpelledPitch,
  type SpelledPitchClass,
  type Step,
} from "../domain/pitch";
import { canonicalChordTones, realizeSourceChordTone } from "./source-chord-tones";
import type { PhrasePlannerConfig, PlannerCandidateKindName, PlannerMeterKey } from "./phrase-planner-config";

/**
 * WAG v1.1 exact phrase planner (design: docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md §2 and Appendix D).
 *
 * A pure, deterministic, integer-cost backward DP over the candidate lattice of one run (a maximal exactly
 * adjacent sequence of sounding decisions of one track inside one phrase). There is no float, no randomness, no
 * clock, and no dependence on object or Map iteration order: the result is the path with the smallest total
 * cost, ties broken by the lexicographically smallest sequence of candidate ordinals. Every cost constant comes
 * from the typed `PhrasePlannerConfig` view of the frozen WAG config.
 *
 * Stage wiring (Intent preview, Activity reachability, Anchor, Solver) lives in the lifecycle modules.
 */

export type PlannerCandidateKind = PlannerCandidateKindName;

export interface PlannerCandidate {
  readonly kind: PlannerCandidateKind;
  readonly pitch: SpelledPitch;
  readonly midi: number;
  /** Source chord tone (CHORD_TONE candidates only). */
  readonly tone?: ChordToneSpec;
  /** Index of the tone in the canonical chord-tone order; 0 for generated NCT candidates. */
  readonly toneOrdinal: number;
  /** Simple generic interval class (1..7) of the candidate above/below the Lead pitch. */
  readonly genericClass: number;
  readonly isColorRole: boolean;
  readonly nct?: { readonly vocabulary: GeneratedNctVocabulary; readonly leadIntervalClass: 3 | 6 };
  /**
   * Position in the total candidate order of its decision, assigned before any lock or restriction filter and
   * never renumbered (restricted grids keep the original ordinals).
   */
  readonly ord: number;
}

export type UnorderedPlannerCandidate = Omit<PlannerCandidate, "ord">;

export interface PlannerDecision {
  readonly lead: SpelledPitch;
  readonly leadMidi: number;
  readonly chord: ParsedChord;
  /** Key of the Source measure the decision lies in (Source measure key, else the song default key). */
  readonly key: KeySignature;
  /** Decision weight w_d = duration weight + metric strength weight (design §2.6.1). */
  readonly weight: number;
  /** The onset is a strong onset of its meter. */
  readonly strong: boolean;
  /** The decision is at most one primary pulse long. */
  readonly shortEnough: boolean;
  /** `anchor-chord-tone` lock demanding this exact Source tone (restricts the candidates; removes NCT candidates). */
  readonly anchorToneLock?: ChordToneSpec;
  /** Solver PitchLock on this decision. */
  readonly pitchLock?: SpelledPitch;
}

export type PlannerProfile = Pick<
  EffectiveArrangementConfig,
  "hardMaxLeapSemitones" | "preferredMaxLeapSemitones" | "allowColorTones" | "presetId"
>;

export type CandidateFilter = (candidate: PlannerCandidate) => boolean;

export interface RunInput {
  readonly decisions: readonly PlannerDecision[];
  readonly role: VocalPlacementRole;
  readonly performer: PerformerProfile;
  readonly profile: PlannerProfile;
  /** Local index of the phrase-final decision of the track when this run contains it (design §2.6.2/§2.6.3). */
  readonly finalIndex?: number;
  /** Sounding pitch of the same track at the end of the previous phrase when it is exactly adjacent (design §2.6.4). */
  readonly entryFrom?: SpelledPitch;
  /** Upper-voice MIDI number per decision (null where the upper voice rests); conditions the lower voice (design §2.8). */
  readonly primary?: readonly (number | null)[];
  /** Per-decision candidate filters applied after ordinals are assigned (Solver: Anchor tone / NCT restriction). */
  readonly restrict?: readonly (CandidateFilter | undefined)[];
  readonly config: PhrasePlannerConfig;
  /** Include the DP tables (cost-to-go and successor) in the result. */
  readonly trace?: boolean;
}

export interface RunTraceNode {
  readonly candidate: PlannerCandidate;
  readonly nodeCost: number;
  /** J: cheapest completion from this node to the end of the run, null when no legal completion exists. */
  readonly costToGo: number | null;
  /** Ordinal of the chosen successor in the next layer; null on the last layer or when infeasible. */
  readonly nextOrd: number | null;
}

export interface RunPlan {
  readonly path: readonly PlannerCandidate[];
  /** E(start) + J_start: the total cost of the run, entry cost included. */
  readonly cost: number;
  readonly entryCost: number;
  /** Node cost of every path candidate. */
  readonly nodeCosts: readonly number[];
  /** Transition cost between consecutive path candidates (length decisions - 1). */
  readonly transitionCosts: readonly number[];
  /** Number of candidates of every lattice layer after the Anchor lock and Solver restriction filters. */
  readonly candidateCounts: readonly number[];
  readonly trace?: readonly (readonly RunTraceNode[])[];
}

const STEPS: readonly Step[] = ["C", "D", "E", "F", "G", "A", "B"];
const STEP_ORDINAL: Readonly<Record<Step, number>> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const NATURAL_SEMITONE: Readonly<Record<Step, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR_SCALE_OFFSETS = [0, 2, 4, 5, 7, 9, 11] as const;
const NATURAL_MINOR_SCALE_OFFSETS = [0, 2, 3, 5, 7, 8, 10] as const;
const ALTERS: readonly Alter[] = [-2, -1, 0, 1, 2];

function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

/** Diatonic position C0 = 0 ... B0 = 6, C1 = 7, ... of a spelled pitch (letter and octave only). */
export function diatonicIndex(pitch: Pick<SpelledPitch, "step" | "octave">): number {
  return pitch.octave * 7 + STEP_ORDINAL[pitch.step];
}

/** Simple generic interval class (1..7) between two pitches, ignoring direction and octaves. */
export function genericIntervalClass(left: SpelledPitch, right: SpelledPitch): number {
  return (Math.abs(diatonicIndex(left) - diatonicIndex(right)) % 7) + 1;
}

function samePitch(left: SpelledPitch, right: SpelledPitch): boolean {
  return left.step === right.step && left.alter === right.alter && left.octave === right.octave;
}

function toneEqual(left: ChordToneSpec, right: ChordToneSpec): boolean {
  return left.degree === right.degree
    && left.alteration === right.alteration
    && left.role === right.role
    && left.origin === right.origin;
}

/** Whether two pitches are a diatonic step apart: a generic second of 1-2 semitones (design §2.5 #6, D15). */
export function isDiatonicStep(left: SpelledPitch, right: SpelledPitch, config: PhrasePlannerConfig): boolean {
  const semitones = Math.abs(pitchMidiNumber(left) - pitchMidiNumber(right));
  const [low, high] = config.generatedNct.diatonicStep.semitones;
  return semitones >= low && semitones <= high
    && Math.abs(diatonicIndex(left) - diatonicIndex(right)) === config.generatedNct.diatonicStep.genericInterval - 1;
}

/**
 * Letter alteration of every step in the key's scale (major, or natural minor), or undefined when some degree
 * cannot be spelled with at most a double accidental. No generated NCT exists in such a key (design §2.4.4, R8).
 */
export function keyDiatonicAlters(key: KeySignature): Readonly<Record<Step, Alter>> | undefined {
  const offsets = key.mode === "minor" ? NATURAL_MINOR_SCALE_OFFSETS : MAJOR_SCALE_OFFSETS;
  const tonicPitchClass = mod(NATURAL_SEMITONE[key.tonic.step] + key.tonic.alter, 12);
  const alters: Partial<Record<Step, Alter>> = {};
  for (let degree = 0; degree < 7; degree += 1) {
    const step = STEPS[(STEP_ORDINAL[key.tonic.step] + degree) % 7];
    const pitchClass = mod(tonicPitchClass + offsets[degree], 12);
    const alter = ALTERS.find((candidate) => mod(NATURAL_SEMITONE[step] + candidate, 12) === pitchClass);
    if (alter === undefined) return undefined;
    alters[step] = alter;
  }
  return alters as Readonly<Record<Step, Alter>>;
}

interface RealizedChordTone {
  readonly tone: ChordToneSpec;
  readonly pitchClass: SpelledPitchClass;
  readonly pitchClassNumber: number;
  readonly ordinal: number;
}

function realizeChord(chord: ParsedChord): { readonly tones: readonly RealizedChordTone[]; readonly unrepresentableCount: number } {
  const tones: RealizedChordTone[] = [];
  let unrepresentableCount = 0;
  canonicalChordTones(chord.tones).forEach((tone, ordinal) => {
    const pitchClass = realizeSourceChordTone(chord.root, tone);
    if (pitchClass === undefined) unrepresentableCount += 1;
    else tones.push({ tone, pitchClass, pitchClassNumber: mod(NATURAL_SEMITONE[pitchClass.step] + pitchClass.alter, 12), ordinal });
  });
  return { tones, unrepresentableCount };
}

/** Number of canonical Source chord tones that have no representable spelling (Activity rest evidence). */
export function sourceToneSpellingExclusionCount(chord: ParsedChord): number {
  return realizeChord(chord).unrepresentableCount;
}

export interface DecisionTimingInput {
  readonly meter: { readonly numerator: number; readonly denominator: number };
  /** Onset offset inside its measure, in quarter notes. */
  readonly offset: Fraction;
  /** Decision duration, in quarter notes. */
  readonly duration: Fraction;
  /** Primary pulse of the measure, in quarter notes. */
  readonly pulse: Fraction;
}

export interface DecisionTiming {
  readonly weight: number;
  readonly strong: boolean;
  readonly shortEnough: boolean;
}

/** Decision weight, strong-onset flag, and the "at most one primary pulse" flag (design §2.6.1, §2.4.2). */
export function decisionTiming(config: PhrasePlannerConfig, input: DecisionTimingInput): DecisionTiming {
  const meterKey = `${input.meter.numerator}/${input.meter.denominator}` as PlannerMeterKey;
  const onsets = config.strongOnsetsByMeter[meterKey];
  if (onsets === undefined) throw new RangeError(`PHRASE_PLANNER_METER_UNSUPPORTED:${meterKey}`);
  const strong = onsets.some((onset) => equalFractions(onset, input.offset));
  const durationWeight = compareFractions(input.duration, multiplyFractions(input.pulse, fraction(2))) >= 0
    ? config.durationWeight.atLeastTwoPrimaryPulses
    : compareFractions(input.duration, input.pulse) >= 0
      ? config.durationWeight.atLeastOnePrimaryPulse
      : config.durationWeight.belowOnePrimaryPulse;
  return {
    weight: durationWeight + (strong ? config.metricStrengthWeight.strong : config.metricStrengthWeight.weak),
    strong,
    shortEnough: compareFractions(input.duration, multiplyFractions(input.pulse, fraction(config.generatedNct.maxDurationPrimaryPulses))) <= 0,
  };
}

type CandidateContext = Pick<PlannerDecision, "lead" | "leadMidi" | "chord">;

/** Source chord-tone candidates exactly as the v1.0.1 selector enumerates them (design §2.4.1), unordered. */
export function chordToneCandidates(
  decision: CandidateContext,
  role: VocalPlacementRole,
  performer: PerformerProfile,
): UnorderedPlannerCandidate[] {
  const candidates: UnorderedPlannerCandidate[] = [];
  for (const { tone, pitchClass, ordinal } of realizeChord(decision.chord).tones) {
    for (let octave = -2; octave <= 10; octave += 1) {
      const pitch: SpelledPitch = { ...pitchClass, octave };
      const midi = pitchMidiNumber(pitch);
      if (midi < 0 || midi > 127 || !containsPitch(performer.hardRange, pitch)) continue;
      if (role === "upper" ? midi <= decision.leadMidi : midi >= decision.leadMidi) continue;
      candidates.push({
        kind: "CHORD_TONE",
        pitch,
        midi,
        tone,
        toneOrdinal: ordinal,
        genericClass: genericIntervalClass(pitch, decision.lead),
        isColorRole: tone.role === "color",
      });
    }
  }
  return candidates;
}

export type PositionInRun = "first" | "inner" | "last";

/**
 * Lead-parallel (Lead is a Source non-chord tone) and colour-parallel (full preset only, Lead is a chord tone on
 * a weak onset) generated NCT candidates: the key-diatonic generic 3rd or 6th of the Lead (design §2.4.2-§2.4.4).
 * The caller guarantees run adjacency; the step-in/step-out requirement is enforced by the transition cost.
 */
export function nctCandidates(
  decision: PlannerDecision,
  role: VocalPlacementRole,
  performer: PerformerProfile,
  positionInRun: PositionInRun,
  config: PhrasePlannerConfig,
  presetId: ArrangementPresetId,
): UnorderedPlannerCandidate[] {
  if (positionInRun !== "inner" || !decision.shortEnough || decision.anchorToneLock !== undefined) return [];
  const enablement = config.generatedNct.presetEnablement[presetId];
  const chord = realizeChord(decision.chord);
  const chordPitchClasses = new Set(chord.tones.map((entry) => entry.pitchClassNumber));
  const leadIsChordTone = chordPitchClasses.has(mod(decision.leadMidi, 12));
  let vocabulary: GeneratedNctVocabulary;
  if (!leadIsChordTone) {
    if (!enablement.leadParallel) return [];
    vocabulary = "lead-parallel";
  } else {
    if (!enablement.colourParallel || decision.strong) return [];
    vocabulary = "colour-parallel";
  }
  const alters = keyDiatonicAlters(decision.key);
  if (alters === undefined) return [];
  const chordSteps = new Set(chord.tones.map((entry) => entry.pitchClass.step));
  const direction = role === "upper" ? 1 : -1;
  const candidates: UnorderedPlannerCandidate[] = [];
  for (const generic of [3, 6] as const) {
    const target = diatonicIndex(decision.lead) + direction * (generic - 1);
    const step = STEPS[mod(target, 7)];
    const pitch: SpelledPitch = { step, alter: alters[step], octave: Math.floor(target / 7) };
    const midi = pitchMidiNumber(pitch);
    const [low, high] = generic === 3 ? config.generatedNct.thirdSemitones : config.generatedNct.sixthSemitones;
    const distance = Math.abs(midi - decision.leadMidi);
    if (distance < low || distance > high) continue;
    if (role === "upper" ? midi <= decision.leadMidi : midi >= decision.leadMidi) continue;
    if (midi < 0 || midi > 127 || !containsPitch(performer.hardRange, pitch)) continue;
    if (chordPitchClasses.has(mod(midi, 12)) || chordSteps.has(step)) continue;
    candidates.push({
      kind: vocabulary === "lead-parallel" ? "LEAD_PARALLEL_NCT" : "COLOUR_PARALLEL_NCT",
      pitch,
      midi,
      toneOrdinal: 0,
      genericClass: generic,
      isColorRole: false,
      nct: { vocabulary, leadIntervalClass: generic },
    });
  }
  return candidates;
}

function candidateOrderKey(candidate: UnorderedPlannerCandidate, leadMidi: number, config: PhrasePlannerConfig): readonly number[] {
  return [
    config.candidateKindOrdinal[candidate.kind],
    Math.abs(candidate.midi - leadMidi),
    candidate.toneOrdinal,
    candidate.midi,
    STEP_ORDINAL[candidate.pitch.step],
    candidate.pitch.alter,
    candidate.pitch.octave,
  ];
}

function compareKeys(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1;
  }
  return 0;
}

/**
 * Sorts candidates into the total order (kind, distance to Lead, chord-tone ordinal, midi, step, alter, octave),
 * drops exact duplicates, and assigns the ordinal `ord` (design §2.4.5). The result does not depend on the input
 * order.
 */
export function orderCandidates(
  candidates: readonly UnorderedPlannerCandidate[],
  leadMidi: number,
  config: PhrasePlannerConfig,
): PlannerCandidate[] {
  const keyed = candidates.map((candidate) => ({ candidate, key: candidateOrderKey(candidate, leadMidi, config) }));
  keyed.sort((left, right) => compareKeys(left.key, right.key));
  const ordered: PlannerCandidate[] = [];
  keyed.forEach((entry, index) => {
    if (index > 0 && compareKeys(keyed[index - 1].key, entry.key) === 0) return;
    ordered.push({ ...entry.candidate, ord: ordered.length });
  });
  return ordered;
}

/** Kind (passing when approach and departure share a direction, else neighbour) and direction of a generated NCT. */
export function classifyNct(
  previousMidi: number,
  midi: number,
  nextMidi: number,
): { readonly kind: "passing" | "neighbor"; readonly direction: "up" | "down" } {
  return {
    kind: Math.sign(midi - previousMidi) === Math.sign(nextMidi - midi) ? "passing" : "neighbor",
    direction: midi > previousMidi ? "up" : "down",
  };
}

function assertCost(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`PHRASE_PLANNER_COST_INVALID:${label}`);
  return value;
}

/** Node cost N_d(x) (design §2.6.2), including the pair-conditioning terms when the run is conditioned. */
export function nodeCost(run: RunInput, index: number, candidate: PlannerCandidate): number {
  const { config, performer, profile } = run;
  const decision = run.decisions[index];
  const weight = decision.weight;
  const distance = Math.abs(candidate.midi - decision.leadMidi);
  let cost = config.verticalIntervalCostBySemitoneClass[distance % 12] * weight;
  if (distance > 12) cost += config.distanceCost.over12SemitonesPerWeight * weight;
  else if (distance >= 10) cost += config.distanceCost.from10To12SemitonesPerWeight * weight;
  if (!containsPitch(performer.comfortableRange, candidate.pitch)) cost += config.rangeCost.outsideComfortablePerWeight * weight;
  else if (performer.preferredTessitura && !containsPitch(performer.preferredTessitura, candidate.pitch)) {
    cost += config.rangeCost.outsidePreferredInsideComfortablePerWeight * weight;
  }
  if (candidate.kind === "CHORD_TONE" && candidate.isColorRole && !profile.allowColorTones) {
    cost += config.sourceColorPolicyCostPerWeight * weight;
  }
  if (candidate.kind === "LEAD_PARALLEL_NCT") cost += config.generatedNct.leadParallelCost;
  if (candidate.kind === "COLOUR_PARALLEL_NCT") {
    cost += config.generatedNct.colourParallel.costBase + config.generatedNct.colourParallel.costPerWeight * weight;
  }
  if (run.finalIndex === index && !(candidate.kind === "CHORD_TONE" && (candidate.genericClass === 3 || candidate.genericClass === 6))) {
    cost += config.phraseFinal.notChordToneGenericThirdOrSixthCost;
  }
  const upper = run.primary?.[index];
  if (upper !== undefined && upper !== null) {
    const spacing = Math.abs(candidate.midi - upper);
    const pair = config.pairConditioning;
    if (mod(candidate.midi, 12) === mod(upper, 12)) cost += pair.samePitchClassCostPerWeight * weight;
    if (spacing > pair.spacing.thresholdSemitones) cost += pair.spacing.costPerWeight * weight;
    if (spacing % 12 === 1 || spacing % 12 === 11) cost += pair.harmonicSecondCostPerWeight * weight;
  }
  return assertCost(cost, "node");
}

/**
 * Transition cost T_d(x -> x') between candidates of consecutive decisions `index` and `index + 1` of the same
 * run (design §2.6.3); undefined when the transition is illegal (hard leap, or a generated NCT that is not
 * approached and left by a diatonic step between chord tones).
 */
export function transitionCost(run: RunInput, index: number, from: PlannerCandidate, to: PlannerCandidate): number | undefined {
  const { config, profile } = run;
  const motion = Math.abs(to.midi - from.midi);
  if (motion > profile.hardMaxLeapSemitones) return undefined;
  const fromGenerated = from.kind !== "CHORD_TONE";
  const toGenerated = to.kind !== "CHORD_TONE";
  if (fromGenerated || toGenerated) {
    if (fromGenerated && toGenerated) return undefined;
    if (!isDiatonicStep(from.pitch, to.pitch, config)) return undefined;
  }
  const leadFrom = run.decisions[index].leadMidi;
  const leadTo = run.decisions[index + 1].leadMidi;
  const leadMotion = leadTo - leadFrom;
  let cost = config.leapCostByMotionSemitones[motion]
    + config.preferredLeapExcessCostPerSemitone * Math.max(0, motion - profile.preferredMaxLeapSemitones);
  if (Math.abs(leadMotion) >= 1 && Math.abs(leadMotion) <= 2) {
    if (motion >= 5) cost += config.stepLeadLeapSurcharge.motion5Plus;
    else if (motion >= 3) cost += config.stepLeadLeapSurcharge.motion3To4;
  }
  if (motion === 0 && leadMotion !== 0) cost += config.obliqueMotionCost;
  const intervalFrom = Math.abs(from.midi - leadFrom) % 12;
  const intervalTo = Math.abs(to.midi - leadTo) % 12;
  if (motion !== 0 && leadMotion !== 0 && intervalFrom === intervalTo && (intervalTo === 0 || intervalTo === 7)) {
    cost += config.parallelPerfectWithLeadCost;
  }
  if (run.finalIndex === index + 1) {
    if (motion >= 5) cost += config.phraseFinal.approachMotion5PlusCost;
    else if (motion >= 3) cost += config.phraseFinal.approachMotion3To4Cost;
  }
  const upperFrom = run.primary?.[index];
  const upperTo = run.primary?.[index + 1];
  if (upperFrom !== undefined && upperFrom !== null && upperTo !== undefined && upperTo !== null
    && motion !== 0 && upperFrom !== upperTo) {
    const before = Math.abs(from.midi - upperFrom) % 12;
    const after = Math.abs(to.midi - upperTo) % 12;
    if (before === after && after === 0) cost += config.pairConditioning.parallelUnisonOrOctaveCost;
    if (before === after && after === 7) cost += config.pairConditioning.parallelFifthCost;
  }
  return assertCost(cost, "transition");
}

/** Soft phrase-entry continuity cost E(x) from the previous phrase's last sounding pitch (design §2.6.4). */
export function entryCost(run: RunInput, candidate: PlannerCandidate): number {
  if (!run.config.phraseEntry.enabled || run.entryFrom === undefined) return 0;
  const table = run.config.leapCostByMotionSemitones;
  const motion = Math.abs(candidate.midi - pitchMidiNumber(run.entryFrom));
  const last = table.length - 1;
  return assertCost(
    motion <= last ? table[motion] : table[last] + run.config.phraseEntry.beyondTwelveSemitonesPerSemitone * (motion - last),
    "entry",
  );
}

export interface LayeredDpProblem {
  /** Candidate ordinals of every layer; the DP identifies candidates by (layer, index) and breaks ties by ordinal. */
  readonly ords: readonly (readonly number[])[];
  readonly nodeCost: (layer: number, index: number) => number;
  /** Undefined when the transition is illegal. */
  readonly transitionCost: (layer: number, index: number, nextIndex: number) => number | undefined;
  readonly entryCost: (index: number) => number;
}

export interface LayeredDpSolution {
  /** Chosen index per layer. */
  readonly path: readonly number[];
  readonly cost: number;
  readonly entryCost: number;
  /** Cost-to-go J per layer and index; Infinity marks a node with no legal completion. */
  readonly costToGo: readonly (readonly number[])[];
  /** Chosen successor index per layer and index (-1 on the last layer and for infeasible nodes). */
  readonly next: readonly (readonly number[])[];
}

/**
 * Exact backward DP over a layered candidate lattice (design §2.7.1). The returned path minimizes the total cost;
 * among equal-cost paths it is the one with the lexicographically smallest ordinal sequence, because every step
 * keeps the successor with the smallest ordinal on equal cost. Infinity is only a "no legal completion" marker and
 * is never added to a cost.
 */
export function solveLayeredDp(problem: LayeredDpProblem): LayeredDpSolution | undefined {
  const layerCount = problem.ords.length;
  if (layerCount === 0) throw new RangeError("PHRASE_PLANNER_EMPTY_RUN");
  const costToGo = problem.ords.map((layer) => layer.map(() => Infinity));
  const next = problem.ords.map((layer) => layer.map(() => -1));
  const lastLayer = layerCount - 1;
  problem.ords[lastLayer].forEach((_, index) => { costToGo[lastLayer][index] = assertCost(problem.nodeCost(lastLayer, index), "node"); });
  for (let layer = lastLayer - 1; layer >= 0; layer -= 1) {
    problem.ords[layer].forEach((_, index) => {
      let best = Infinity;
      let bestIndex = -1;
      problem.ords[layer + 1].forEach((nextOrd, nextIndex) => {
        const remaining = costToGo[layer + 1][nextIndex];
        if (remaining === Infinity) return;
        const transition = problem.transitionCost(layer, index, nextIndex);
        if (transition === undefined) return;
        const total = assertCost(transition + remaining, "path");
        if (total < best || (total === best && nextOrd < problem.ords[layer + 1][bestIndex])) {
          best = total;
          bestIndex = nextIndex;
        }
      });
      if (bestIndex >= 0) {
        costToGo[layer][index] = assertCost(problem.nodeCost(layer, index) + best, "path");
        next[layer][index] = bestIndex;
      }
    });
  }
  let start = -1;
  let startCost = Infinity;
  let startEntry = 0;
  problem.ords[0].forEach((ord, index) => {
    if (costToGo[0][index] === Infinity) return;
    const entry = assertCost(problem.entryCost(index), "entry");
    const total = assertCost(entry + costToGo[0][index], "path");
    if (total < startCost || (total === startCost && ord < problem.ords[0][start])) {
      startCost = total;
      start = index;
      startEntry = entry;
    }
  });
  if (start < 0) return undefined;
  const path = [start];
  for (let layer = 0; layer < lastLayer; layer += 1) path.push(next[layer][path[layer]]);
  return { path, cost: startCost, entryCost: startEntry, costToGo, next };
}

/** The candidate lattice of every decision of a run: ordered, then narrowed by locks and restrictions (design §2.4-§2.5). */
export function runCandidateLayers(input: RunInput): readonly (readonly PlannerCandidate[])[] {
  const count = input.decisions.length;
  if (count === 0) throw new RangeError("PHRASE_PLANNER_EMPTY_RUN");
  if (input.restrict !== undefined && input.restrict.length !== count) throw new RangeError("PHRASE_PLANNER_RESTRICT_LENGTH");
  if (input.primary !== undefined && input.primary.length !== count) throw new RangeError("PHRASE_PLANNER_PRIMARY_LENGTH");
  if (input.profile.hardMaxLeapSemitones >= input.config.leapCostByMotionSemitones.length) {
    throw new RangeError("PHRASE_PLANNER_HARD_LEAP_EXCEEDS_COST_TABLE");
  }
  return input.decisions.map((decision, index) => {
    const position: PositionInRun = index === 0 ? "first" : index === count - 1 ? "last" : "inner";
    let candidates = orderCandidates([
      ...chordToneCandidates(decision, input.role, input.performer),
      ...nctCandidates(decision, input.role, input.performer, position, input.config, input.profile.presetId),
    ], decision.leadMidi, input.config);
    const toneLock = decision.anchorToneLock;
    if (toneLock !== undefined) {
      candidates = candidates.filter((candidate) => candidate.kind === "CHORD_TONE" && candidate.tone !== undefined && toneEqual(candidate.tone, toneLock));
    }
    const restriction = input.restrict?.[index];
    if (restriction !== undefined) candidates = candidates.filter(restriction);
    const pitchLock = decision.pitchLock;
    if (pitchLock !== undefined) candidates = candidates.filter((candidate) => samePitch(candidate.pitch, pitchLock));
    return candidates;
  });
}

/**
 * Plans one run: the minimum-cost legal path over the candidate lattice, or "infeasible" when no legal path
 * exists under the given locks and restrictions (design §2.7, Appendix D).
 */
export function planRun(input: RunInput): RunPlan | "infeasible" {
  const layers = runCandidateLayers(input);
  const solution = solveLayeredDp({
    ords: layers.map((layer) => layer.map((candidate) => candidate.ord)),
    nodeCost: (layer, index) => nodeCost(input, layer, layers[layer][index]),
    transitionCost: (layer, index, nextIndex) => transitionCost(input, layer, layers[layer][index], layers[layer + 1][nextIndex]),
    entryCost: (index) => entryCost(input, layers[0][index]),
  });
  if (solution === undefined) return "infeasible";
  const path = solution.path.map((index, layer) => layers[layer][index]);
  const nodeCosts = path.map((candidate, layer) => nodeCost(input, layer, candidate));
  const transitionCosts = path.slice(1).map((candidate, layer) => {
    const cost = transitionCost(input, layer, path[layer], candidate);
    if (cost === undefined) throw new RangeError("PHRASE_PLANNER_PATH_ILLEGAL");
    return cost;
  });
  return {
    path,
    cost: solution.cost,
    entryCost: solution.entryCost,
    nodeCosts,
    transitionCosts,
    candidateCounts: layers.map((layer) => layer.length),
    ...(input.trace ? {
      trace: layers.map((layer, layerIndex) => layer.map((candidate, index): RunTraceNode => {
        const remaining = solution.costToGo[layerIndex][index];
        const successor = solution.next[layerIndex][index];
        return {
          candidate,
          nodeCost: nodeCost(input, layerIndex, candidate),
          costToGo: remaining === Infinity ? null : remaining,
          nextOrd: successor < 0 ? null : layers[layerIndex + 1][successor].ord,
        };
      })),
    } : {}),
  };
}

export interface ReachabilityDecision {
  /** The decision has a Lead pitch and an ok chord span and the track has a role in the phrase. */
  readonly eligible: boolean;
  readonly lead?: SpelledPitch;
  readonly chord?: ParsedChord;
  /** Activity lock state for this decision, when valid. */
  readonly lock?: "rest" | "independent-note";
}

export type ReachabilityOutcome =
  | { readonly state: "note" }
  | {
    readonly state: "rest";
    /** Only for hard-impossibility rests (no evidence for Lead rests, N.C., role-less tracks, rest locks). */
    readonly evidence?: {
      readonly continuityState: "continuous" | "reentry" | "initial";
      readonly sourceToneSpellingExclusionCount: number;
    };
  }
  | { readonly state: "blocked"; readonly reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" };

/**
 * Activity forward reachability (design §2.3, D11) for the consecutive decisions of one track in one phrase: a
 * decision sounds when some Source chord-tone pitch of it is reachable by hard-legal leaps from a chord-tone
 * pitch reachable at the previous sounding decision; the reachable set restarts after every rest. Because every
 * sounding decision keeps a non-empty reachable set, a chord-tone-only path through each run always exists.
 */
export function reachability(
  decisions: readonly ReachabilityDecision[],
  role: VocalPlacementRole,
  performer: PerformerProfile,
  hardMaxLeapSemitones: number,
): ReachabilityOutcome[] {
  const outcomes: ReachabilityOutcome[] = [];
  let reachable: readonly number[] = [];
  let previousSounding = false;
  let continuity: "initial" | "reentry" | "continuous" = "initial";
  const afterNonSounding = (): void => {
    previousSounding = false;
    reachable = [];
    continuity = continuity === "initial" ? "initial" : "reentry";
  };
  for (const decision of decisions) {
    if (!decision.eligible || decision.lock === "rest") {
      outcomes.push({ state: "rest" });
      afterNonSounding();
      continue;
    }
    if (decision.lead === undefined || decision.chord === undefined) throw new RangeError("PHRASE_PLANNER_REACHABILITY_INPUT");
    const pitches = [...new Set(chordToneCandidates({
      lead: decision.lead, leadMidi: pitchMidiNumber(decision.lead), chord: decision.chord,
    }, role, performer).map((candidate) => candidate.midi))].sort((left, right) => left - right);
    let reached = pitches;
    if (previousSounding) {
      let first = 0;
      reached = pitches.filter((midi) => {
        while (first < reachable.length && reachable[first] < midi - hardMaxLeapSemitones) first += 1;
        return first < reachable.length && reachable[first] <= midi + hardMaxLeapSemitones;
      });
    }
    if (reached.length === 0) {
      if (decision.lock === "independent-note") outcomes.push({ state: "blocked", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" });
      else {
        outcomes.push({
          state: "rest",
          evidence: { continuityState: continuity, sourceToneSpellingExclusionCount: sourceToneSpellingExclusionCount(decision.chord) },
        });
      }
      afterNonSounding();
      continue;
    }
    outcomes.push({ state: "note" });
    reachable = reached;
    previousSounding = true;
    continuity = "continuous";
  }
  return outcomes;
}
