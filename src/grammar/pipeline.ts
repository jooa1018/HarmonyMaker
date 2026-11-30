import { APPLICATION_ALGORITHM_VERSION_REGISTRY } from "../app/algorithm-version-registry";
import { loadAccompanimentConfig } from "../accompaniment/deterministic";
import { buildArrangementCandidate, validateGenerationResultState, type CandidateOrdinalRegistry } from "../domain/generation/candidate";
import type {
  ArrangementCandidate,
  ArrangementGenerationResult,
  FullSongMetrics,
  TextureDensityMetrics,
} from "../domain/generation/model";
import { createDiagnostics, type Diagnostic } from "../domain/diagnostics";
import { digestGenerationInput } from "../domain/digest/stages";
import {
  addFractions,
  compareFractions,
  divideFractions,
  fraction,
  type Fraction,
} from "../domain/fraction";
import type { ArrangementActivityPlan, ArrangementAnchorPlan, ArrangementIntentPlan } from "../domain/plans";
import { pitchMidiNumber, containsPitch, type SpelledPitch } from "../domain/pitch";
import {
  countRate,
  durationRate,
  extendedCountRate,
  type CountRateMetric,
  type DurationRateMetric,
} from "../domain/rates";
import { comparePositions, compareRanges, type MusicalPosition, type MusicalRange } from "../domain/time";
import type { VocalPlacementRole } from "../domain/performer";
import {
  placementRoleFor,
  prepareWagLifecycle,
  primaryPulseAt,
  rangeDuration,
  type PreparedWagLifecycle,
  type WagLifecycleInput,
} from "./lifecycle";
import { genericIntervalClass } from "./phrase-planner";
import {
  immutableTrackProjectionEqual,
  type SolvedWagDecision,
  type SolvedWagTrack,
  type WagLocalSolverOutput,
} from "./solver";

export type WagCandidateReasonCode =
  | "OPTIONAL_MARGINAL_NOT_PERCEPTIBLE"
  | "OPTIONAL_MARGINAL_LASI_REJECTED"
  | "OPTIONAL_PAIR_LASI_REJECTED"
  | "OPTIONAL_PAIR_DEGRADED_TO_SINGLE";

export interface WagMarginalMetrics {
  readonly independentSoundingDuration: Fraction;
  readonly participationCoverage: DurationRateMetric;
  readonly localRestFallbackDuration: Fraction;
  readonly localRestFallbackCount: number;
  /** Sounding time whose generic interval to the Lead is a 3rd or 6th. */
  readonly thirdSixthRelationDuration: Fraction;
  /** Consecutive decisions of a phrase that repeat the same pitch. */
  readonly holdCount: number;
  readonly holdDuration: Fraction;
  readonly generatedNctCount: number;
  readonly generatedNctDuration: Fraction;
  readonly colourNctCount: number;
  /** Phrase-final decisions that are chord tones at a generic 3rd or 6th below/above the Lead, and all phrase-final decisions. */
  readonly phraseFinalThirdSixthCount: number;
  readonly phraseFinalCount: number;
  readonly hardRangeDuration: Fraction;
  readonly comfortableRangeDuration: Fraction;
  readonly preferredRangeDuration: Fraction;
  readonly localRestDurationBp: number;
  readonly hardOnlyRangeDurationBp: number;
  readonly preferredMissDurationBp: number;
  readonly maxLeapSemitones: number;
  readonly preferredLeapExcessSemitoneSum: number;
  readonly totalMotionSemitones: number;
  readonly leadProximityDurationBp: number;
  readonly longestRepeatedDirectedRelationRun: number;
  readonly sourceChordRespect: CountRateMetric;
  readonly perceptible: boolean;
  readonly firstPitch?: SpelledPitch;
  readonly lastPitch?: SpelledPitch;
  readonly placementRole: VocalPlacementRole;
}

export interface WagMarginalAdmission {
  readonly track: SolvedWagTrack;
  readonly placementRole: VocalPlacementRole;
  readonly candidateStatus: "complete" | "partial";
  readonly lasiPass: true;
  readonly metrics: WagMarginalMetrics;
  readonly candidate?: ArrangementCandidate;
}

export interface WagPairMetrics {
  readonly overlapDuration: Fraction;
  readonly threeDistinctPitchDuration: Fraction;
  readonly threeDistinctPitchDecisionCount: number;
  /** Time in which the Lead and both harmonies sound with fewer than three distinct pitch classes. */
  readonly fewerThanThreePitchClassDuration: Fraction;
  /** Consecutive decisions of a phrase in which both harmonies change pitch, and those that are parallel P1/P8 or P5. */
  readonly jointMoveCount: number;
  readonly parallelPerfectCount: number;
  readonly dropoutParity: boolean;
  readonly upperLowerSpreadSemitones: readonly number[];
}

export interface WagCandidateRejection {
  readonly scope: "marginal" | "pair";
  readonly reason: WagCandidateReasonCode;
  readonly trackPlanIds: readonly string[];
}

export interface WagGenerationAssembly {
  readonly result: ArrangementGenerationResult;
  readonly defaultCandidateId?: string;
  readonly marginals: readonly WagMarginalAdmission[];
  readonly pairMetrics?: WagPairMetrics;
  readonly rejections: readonly WagCandidateRejection[];
}

const ZERO = fraction(0);
const STEP_ORDINAL = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 } as const;
const ROLE_ORDINAL: Readonly<Record<VocalPlacementRole, number>> = { upper: 0, lower: 1 };

function sumDurations(
  prepared: PreparedWagLifecycle,
  decisions: readonly SolvedWagDecision[],
  predicate: (decision: SolvedWagDecision) => boolean,
): Fraction {
  return decisions.reduce((sum, decision) => predicate(decision)
    ? addFractions(sum, rangeDuration(decision.range, prepared.measureDurations))
    : sum, ZERO);
}

function equalRange(left: MusicalRange, right: MusicalRange): boolean {
  return compareRanges(left, right) === 0;
}

function percentage(metric: DurationRateMetric): number {
  return metric.valueBp ?? 0;
}

function pitchEqual(left: SpelledPitch, right: SpelledPitch): boolean {
  return left.step === right.step && left.alter === right.alter && left.octave === right.octave;
}

function marginalMetrics(
  prepared: PreparedWagLifecycle,
  track: SolvedWagTrack,
  role: VocalPlacementRole,
): WagMarginalMetrics {
  const performer = prepared.performerByTrackId[track.trackPlanId];
  if (!performer) throw new RangeError(`TRACK_ASSIGNMENT_INVALID:${track.trackPlanId}`);
  const chordIsOk = (decision: SolvedWagDecision): boolean => decision.chordSpanId !== undefined
    && prepared.input.effectiveChordTimeline.spans.find((span) => span.id === decision.chordSpanId)?.parseResult.status === "ok";
  const evaluable = track.decisions.filter((decision) => decision.leadPitch !== null && chordIsOk(decision));
  const sounding = track.decisions.filter((decision) => decision.selectedPitch !== undefined);
  const denominator = sumDurations(prepared, evaluable, () => true);
  const independentSoundingDuration = sumDurations(prepared, sounding, () => true);
  const localRestDecisions = evaluable.filter((decision) => decision.activity.state === "rest");
  const localRestFallbackDuration = sumDurations(prepared, localRestDecisions, () => true);
  const comfortableRangeDuration = sumDurations(prepared, sounding, (decision) =>
    Boolean(decision.selectedPitch && containsPitch(performer.comfortableRange, decision.selectedPitch)));
  const preferredRangeDuration = performer.preferredTessitura
    ? sumDurations(prepared, sounding, (decision) =>
      Boolean(decision.selectedPitch && containsPitch(performer.preferredTessitura!, decision.selectedPitch)))
    : comfortableRangeDuration;
  const hardOnlyDuration = sumDurations(prepared, sounding, (decision) =>
    Boolean(decision.selectedPitch && !containsPitch(performer.comfortableRange, decision.selectedPitch)));
  const preferredMissDuration = performer.preferredTessitura
    ? sumDurations(prepared, sounding, (decision) =>
      Boolean(decision.selectedPitch && !containsPitch(performer.preferredTessitura!, decision.selectedPitch)))
    : sumDurations(prepared, sounding, (decision) =>
      Boolean(decision.selectedPitch && !containsPitch(performer.comfortableRange, decision.selectedPitch)));
  const leadProximityDuration = sumDurations(prepared, sounding, (decision) =>
    Boolean(decision.selectedPitch && decision.leadPitch
      && Math.abs(pitchMidiNumber(decision.selectedPitch) - pitchMidiNumber(decision.leadPitch)) < 3));
  let maxLeapSemitones = 0;
  let preferredLeapExcessSemitoneSum = 0;
  let totalMotionSemitones = 0;
  let previous: SpelledPitch | undefined;
  let previousPhraseId: string | undefined;
  let previousRelation: number | undefined;
  let currentRun = 0;
  let longestRepeatedDirectedRelationRun = 0;
  for (const decision of track.decisions) {
    // A rest and a canonical phrase boundary both release ordinary leap continuity (WAG §9.6, §9.7, §13.1; no lock
    // kind sustains across a phrase boundary, §14.5). The validator's §19.2 key counts moves the same way.
    if (!decision.selectedPitch || decision.phraseId !== previousPhraseId) {
      previous = undefined;
      previousRelation = undefined;
      currentRun = 0;
    }
    previousPhraseId = decision.selectedPitch ? decision.phraseId : undefined;
    if (!decision.selectedPitch) continue;
    if (previous) {
      const leap = Math.abs(pitchMidiNumber(decision.selectedPitch) - pitchMidiNumber(previous));
      maxLeapSemitones = Math.max(maxLeapSemitones, leap);
      totalMotionSemitones += leap;
      preferredLeapExcessSemitoneSum += Math.max(0, leap - prepared.input.effectiveConfig.preferredMaxLeapSemitones);
    }
    const relation = decision.leadPitch
      ? pitchMidiNumber(decision.selectedPitch) - pitchMidiNumber(decision.leadPitch)
      : undefined;
    if (relation !== undefined && relation === previousRelation) currentRun += 1;
    else currentRun = 1;
    longestRepeatedDirectedRelationRun = Math.max(longestRepeatedDirectedRelationRun, currentRun);
    previousRelation = relation;
    previous = decision.selectedPitch;
  }
  const thirdOrSixth = (decision: SolvedWagDecision): boolean => {
    if (!decision.selectedPitch || !decision.leadPitch) return false;
    const generic = genericIntervalClass(decision.selectedPitch, decision.leadPitch);
    return generic === 3 || generic === 6;
  };
  let holdCount = 0;
  let holdDuration = ZERO;
  let phraseFinalCount = 0;
  let phraseFinalThirdSixthCount = 0;
  sounding.forEach((decision, index) => {
    const following = sounding[index + 1];
    const hasLaterSoundInPhrase = following !== undefined && following.phraseId === decision.phraseId;
    // A repeated pitch inside a phrase (design D3: a hold is a zero-motion move).
    const previousDecision = sounding[index - 1];
    if (previousDecision && previousDecision.phraseId === decision.phraseId
      && comparePositions(previousDecision.range.end, decision.range.start) === 0
      && decision.selectedPitch && previousDecision.selectedPitch
      && pitchMidiNumber(decision.selectedPitch) === pitchMidiNumber(previousDecision.selectedPitch)) {
      holdCount += 1;
      holdDuration = addFractions(holdDuration, rangeDuration(decision.range, prepared.measureDurations));
    }
    if (hasLaterSoundInPhrase) return;
    phraseFinalCount += 1;
    if (decision.candidateKind === "CHORD_TONE" && thirdOrSixth(decision)) phraseFinalThirdSixthCount += 1;
  });
  const generated = sounding.filter((decision) => decision.candidateKind !== undefined && decision.candidateKind !== "CHORD_TONE");
  const anchorNoteCount = sounding.filter((decision) => decision.candidateKind === "CHORD_TONE").length;
  return {
    independentSoundingDuration,
    participationCoverage: durationRate(independentSoundingDuration, denominator),
    localRestFallbackDuration,
    localRestFallbackCount: localRestDecisions.length,
    thirdSixthRelationDuration: sumDurations(prepared, sounding, thirdOrSixth),
    holdCount,
    holdDuration,
    generatedNctCount: generated.length,
    generatedNctDuration: sumDurations(prepared, generated, () => true),
    colourNctCount: generated.filter((decision) => decision.candidateKind === "COLOUR_PARALLEL_NCT").length,
    phraseFinalThirdSixthCount,
    phraseFinalCount,
    hardRangeDuration: independentSoundingDuration,
    comfortableRangeDuration,
    preferredRangeDuration,
    localRestDurationBp: percentage(durationRate(localRestFallbackDuration, denominator)),
    hardOnlyRangeDurationBp: percentage(durationRate(hardOnlyDuration, denominator)),
    preferredMissDurationBp: percentage(durationRate(preferredMissDuration, denominator)),
    maxLeapSemitones,
    preferredLeapExcessSemitoneSum,
    totalMotionSemitones,
    leadProximityDurationBp: percentage(durationRate(leadProximityDuration, denominator)),
    longestRepeatedDirectedRelationRun,
    sourceChordRespect: countRate(anchorNoteCount, anchorNoteCount),
    perceptible: track.perceptible,
    ...(sounding[0]?.selectedPitch ? { firstPitch: sounding[0].selectedPitch } : {}),
    ...(sounding.at(-1)?.selectedPitch ? { lastPitch: sounding.at(-1)!.selectedPitch } : {}),
    placementRole: role,
  };
}

function candidateOrdinals(
  prepared: PreparedWagLifecycle,
  anchorPlan: ArrangementAnchorPlan,
): CandidateOrdinalRegistry {
  const lyricIds = prepared.input.source.sourceMeasures.flatMap((measure) =>
    measure.lyricTokens.map((token) => token.id));
  const directives = anchorPlan.phraseAnchorPlans.flatMap((phrase) => phrase.anchorDirectives)
    .sort((left, right) => comparePositions(left.position, right.position)
      || prepared.ordinals.trackOrdinalById[left.trackPlanId] - prepared.ordinals.trackOrdinalById[right.trackPlanId]);
  return {
    trackOrdinalById: prepared.ordinals.trackOrdinalById,
    lyricOrdinalById: Object.fromEntries(lyricIds.map((id, ordinal) => [id, ordinal])),
    anchorDirectiveOrdinalById: Object.fromEntries(directives.map((directive, ordinal) => [directive.id, ordinal])),
  };
}

function candidatePathKey(
  tracks: readonly SolvedWagTrack[],
  ordinals: CandidateOrdinalRegistry,
): string {
  if (tracks.length === 0) return "wag1-phrase-v1|tx=0";
  const uniqueRanges = tracks.flatMap((track) => track.decisions.map((decision) => decision.range))
    .sort(compareRanges)
    .filter((range, index, ranges) => index === 0 || !equalRange(range, ranges[index - 1]));
  const entries: Array<{ readonly decisionOrdinal: number; readonly track: SolvedWagTrack; readonly decision: SolvedWagDecision }> = [];
  for (const track of tracks) {
    for (const decision of track.decisions) {
      const decisionOrdinal = uniqueRanges.findIndex((range) => equalRange(range, decision.range));
      entries.push({ decisionOrdinal, track, decision });
    }
  }
  entries.sort((left, right) => left.decisionOrdinal - right.decisionOrdinal || left.track.trackOrdinal - right.track.trackOrdinal);
  const priorSounding = new Map<string, boolean>();
  return ["wag1-phrase-v1", "tx=2", ...entries.map(({ decisionOrdinal, track, decision }) => {
    const sounding = decision.selectedPitch !== undefined;
    const hadPrior = priorSounding.has(track.trackPlanId);
    const wasSounding = priorSounding.get(track.trackPlanId) ?? false;
    const transition = sounding ? (wasSounding ? 2 : hadPrior ? 3 : 1) : wasSounding ? 4 : 0;
    priorSounding.set(track.trackPlanId, sounding);
    const directiveOrdinal = decision.originDirectiveId === undefined
      ? -1
      : ordinals.anchorDirectiveOrdinalById[decision.originDirectiveId];
    if (!Number.isSafeInteger(directiveOrdinal)) throw new RangeError("missing canonical anchor directive ordinal");
    const pitch = decision.selectedPitch;
    return `d=${decisionOrdinal},tr=${track.trackOrdinal},a=${transition},dir=${directiveOrdinal},m=${pitch ? pitchMidiNumber(pitch) : -1},s=${pitch ? STEP_ORDINAL[pitch.step] : -1},x=${pitch?.alter ?? 0},o=${pitch?.octave ?? -1}`;
  })].join("|");
}

function sectionDensity(
  prepared: PreparedWagLifecycle,
  tracks: readonly SolvedWagTrack[],
): Readonly<Record<string, TextureDensityMetrics>> {
  const result: Record<string, TextureDensityMetrics> = {};
  for (const section of prepared.sections) {
    const sectionAtoms = prepared.input.sourceLeadAtomization.atoms.filter((atom) =>
      atom.range.start.performanceMeasureIndex >= section.startPerformanceMeasureIndex
      && atom.range.start.performanceMeasureIndex < section.endPerformanceMeasureIndexExclusive
      && atom.pitch !== null);
    const decisionRanges = tracks.length === 0
      ? sectionAtoms.map((atom) => atom.range)
      : tracks.flatMap((track) => track.decisions
        .filter((decision) => decision.sectionOccurrenceId === section.id && decision.leadPitch !== null)
        .map((decision) => decision.range))
        .sort(compareRanges)
        .filter((range, index, ranges) => index === 0 || !equalRange(range, ranges[index - 1]));
    const denominator = decisionRanges.reduce((sum, range) => addFractions(sum, rangeDuration(range, prepared.measureDurations)), ZERO);
    let participation = ZERO;
    let divergence = ZERO;
    let exactlyTwo = ZERO;
    let exactlyThree = ZERO;
    const spreads: number[] = [];
    let maxSimultaneous = 0;
    for (const range of decisionRanges) {
      const atom = sectionAtoms.find((candidate) => comparePositions(candidate.range.start, range.start) <= 0
        && comparePositions(range.end, candidate.range.end) <= 0);
      if (!atom?.pitch) continue;
      const notes = tracks.flatMap((track) => track.decisions.filter((decision) => equalRange(decision.range, range) && decision.selectedPitch).map((decision) => decision.selectedPitch!));
      const duration = rangeDuration(range, prepared.measureDurations);
      if (notes.length > 0) participation = addFractions(participation, duration);
      if (notes.some((note) => !pitchEqual(note, atom.pitch!))) divergence = addFractions(divergence, duration);
      const distinct = new Set([pitchMidiNumber(atom.pitch!), ...notes.map(pitchMidiNumber)]).size;
      if (distinct === 2) exactlyTwo = addFractions(exactlyTwo, duration);
      if (distinct === 3) exactlyThree = addFractions(exactlyThree, duration);
      maxSimultaneous = Math.max(maxSimultaneous, notes.length);
      if (notes.length > 0) {
        const midis = [pitchMidiNumber(atom.pitch!), ...notes.map(pitchMidiNumber)];
        spreads.push(Math.max(...midis) - Math.min(...midis));
      }
    }
    const leadAttackCount = new Set(sectionAtoms.map((atom) => atom.sourceEventId)).size;
    const harmonyAttackCount = tracks.reduce((count, track) => count + track.eventPayloads.filter((event) =>
      event.kind === "note" && !event.tieStop
      && event.range.start.performanceMeasureIndex >= section.startPerformanceMeasureIndex
      && event.range.start.performanceMeasureIndex < section.endPerformanceMeasureIndexExclusive).length, 0);
    const orderedSpreads = spreads.sort((left, right) => left - right);
    result[section.id] = {
      participationCoverage: durationRate(participation, denominator),
      harmonyAttackRatio: extendedCountRate(harmonyAttackCount, leadAttackCount),
      harmonyOverLeadRestCoverage: durationRate(ZERO, ZERO),
      maxSimultaneousHarmonyTracks: Math.min(2, maxSimultaneous) as 0 | 1 | 2,
      harmonicDivergenceCoverage: durationRate(divergence, denominator),
      exactlyTwoPitchCoverage: durationRate(exactlyTwo, denominator),
      exactlyThreePitchCoverage: durationRate(exactlyThree, denominator),
      medianRegisterSpreadSemitones: orderedSpreads.length === 0 ? 0 : orderedSpreads[Math.floor((orderedSpreads.length - 1) / 2)],
    };
  }
  return result;
}

function fullSongMetrics(
  prepared: PreparedWagLifecycle,
  tracks: readonly SolvedWagTrack[],
  diagnostics: readonly Diagnostic[],
  anchorPlan: ArrangementAnchorPlan,
): FullSongMetrics {
  // Persisted song-level metric: only a rest resets it. src/integrity/candidate-evidence.ts and
  // edited-snapshot-validation.ts re-derive it with exact equality, so its rule changes only in all three places.
  const maxLeapSemitonesByTrack = Object.fromEntries(tracks.map((track) => {
    let previous: SpelledPitch | undefined;
    let maxLeap = 0;
    for (const decision of track.decisions) {
      if (!decision.selectedPitch) {
        previous = undefined;
        continue;
      }
      if (previous) maxLeap = Math.max(maxLeap, Math.abs(pitchMidiNumber(decision.selectedPitch) - pitchMidiNumber(previous)));
      previous = decision.selectedPitch;
    }
    return [track.trackPlanId, maxLeap];
  }));
  // Design §7.4 (D30): chord-tone Anchor notes are the Source-respect population; generated NCT notes are excluded.
  const anchorNoteCount = tracks.reduce((count, track) => count + track.eventPayloads.filter((event) =>
    event.kind === "note" && event.source === "anchor").length, 0);
  const trackIds = new Set(tracks.map((track) => track.trackPlanId));
  const nctPlans = anchorPlan.phraseAnchorPlans.flatMap((phrase) => phrase.nctPlans).filter((plan) => trackIds.has(plan.trackPlanId));
  const resolvedNctPlanCount = nctPlans.filter((plan) => tracks.find((track) => track.trackPlanId === plan.trackPlanId)
    ?.eventPayloads.some((event) => event.kind === "note"
      && event.originDirectiveId === plan.resolutionDirectiveId
      && comparePositions(event.range.start, plan.resolutionDeadline) <= 0)).length;
  return {
    densityBySectionOccurrence: sectionDensity(prepared, tracks),
    maxLeapSemitonesByTrack,
    hardDiagnosticCount: diagnostics.filter((entry) => entry.severity === "blocking" || entry.severity === "error").length,
    plannedNctResolution: countRate(resolvedNctPlanCount, nctPlans.length),
    sourceChordRespect: countRate(anchorNoteCount, anchorNoteCount),
  };
}

function h1Compare(left: WagMarginalAdmission, right: WagMarginalAdmission): number {
  const status = (left.candidateStatus === "complete" ? 0 : 1) - (right.candidateStatus === "complete" ? 0 : 1);
  if (status !== 0) return status;
  const tupleLeft = [
    left.metrics.localRestDurationBp,
    left.metrics.hardOnlyRangeDurationBp,
    left.metrics.preferredMissDurationBp,
    left.metrics.preferredLeapExcessSemitoneSum,
    left.metrics.totalMotionSemitones,
    left.metrics.leadProximityDurationBp,
    left.track.trackOrdinal,
    ROLE_ORDINAL[left.placementRole],
  ];
  const tupleRight = [
    right.metrics.localRestDurationBp,
    right.metrics.hardOnlyRangeDurationBp,
    right.metrics.preferredMissDurationBp,
    right.metrics.preferredLeapExcessSemitoneSum,
    right.metrics.totalMotionSemitones,
    right.metrics.leadProximityDurationBp,
    right.track.trackOrdinal,
    ROLE_ORDINAL[right.placementRole],
  ];
  for (let index = 0; index < tupleLeft.length; index += 1) {
    if (tupleLeft[index] !== tupleRight[index]) return tupleLeft[index] - tupleRight[index];
  }
  return (left.candidate?.contentDigest ?? "").localeCompare(right.candidate?.contentDigest ?? "");
}

function pairScreen(
  prepared: PreparedWagLifecycle,
  upper: WagMarginalAdmission,
  lower: WagMarginalAdmission,
): { readonly accepted: true; readonly metrics: WagPairMetrics } | { readonly accepted: false } {
  if (!upper.candidate || !lower.candidate || upper.candidateStatus !== "complete" || lower.candidateStatus !== "complete") return { accepted: false };
  const upperPerformer = prepared.input.assignments.find((assignment) => assignment.trackPlanId === upper.track.trackPlanId)?.performerId;
  const lowerPerformer = prepared.input.assignments.find((assignment) => assignment.trackPlanId === lower.track.trackPlanId)?.performerId;
  if (!upperPerformer || upperPerformer === lowerPerformer) return { accepted: false };
  let overlapDuration = ZERO;
  let threeDistinctPitchDuration = ZERO;
  let threeDistinctPitchDecisionCount = 0;
  let fewerThanThreePitchClassDuration = ZERO;
  let jointMoveCount = 0;
  let parallelPerfectCount = 0;
  const spreads: number[] = [];
  // WAG §18.3 item 9: overlap counted in primary pulses, each overlap decision in the pulse at its own start.
  let overlapPrimaryPulses = ZERO;
  let previousPair: { readonly phraseId: string; readonly end: MusicalPosition; readonly upper: number; readonly lower: number } | undefined;
  for (const upperDecision of upper.track.decisions) {
    const lowerDecision = lower.track.decisions.find((decision) => equalRange(decision.range, upperDecision.range));
    if (!upperDecision.selectedPitch || !upperDecision.leadPitch || !lowerDecision?.selectedPitch || !lowerDecision.leadPitch) {
      previousPair = undefined;
      continue;
    }
    const upperMidi = pitchMidiNumber(upperDecision.selectedPitch);
    const leadMidi = pitchMidiNumber(upperDecision.leadPitch);
    const lowerMidi = pitchMidiNumber(lowerDecision.selectedPitch);
    if (!(upperMidi > leadMidi && leadMidi > lowerMidi)) return { accepted: false };
    const duration = rangeDuration(upperDecision.range, prepared.measureDurations);
    overlapDuration = addFractions(overlapDuration, duration);
    overlapPrimaryPulses = addFractions(overlapPrimaryPulses, divideFractions(duration, primaryPulseAt(prepared, upperDecision.range.start)));
    if (new Set([upperMidi, leadMidi, lowerMidi]).size === 3) {
      threeDistinctPitchDecisionCount += 1;
      threeDistinctPitchDuration = addFractions(threeDistinctPitchDuration, duration);
    }
    if (new Set([upperMidi % 12, leadMidi % 12, lowerMidi % 12]).size < 3) {
      fewerThanThreePitchClassDuration = addFractions(fewerThanThreePitchClassDuration, duration);
    }
    if (previousPair && previousPair.phraseId === upperDecision.phraseId
      && comparePositions(previousPair.end, upperDecision.range.start) === 0
      && previousPair.upper !== upperMidi && previousPair.lower !== lowerMidi) {
      jointMoveCount += 1;
      const before = Math.abs(previousPair.upper - previousPair.lower) % 12;
      const after = Math.abs(upperMidi - lowerMidi) % 12;
      if (before === after && (after === 0 || after === 7)) parallelPerfectCount += 1;
    }
    previousPair = { phraseId: upperDecision.phraseId, end: upperDecision.range.end, upper: upperMidi, lower: lowerMidi };
    spreads.push(upperMidi - lowerMidi);
  }
  if (compareFractions(overlapPrimaryPulses, fraction(1)) < 0) return { accepted: false };
  if (threeDistinctPitchDecisionCount < 2) return { accepted: false };
  return {
    accepted: true,
    metrics: {
      overlapDuration,
      threeDistinctPitchDuration,
      threeDistinctPitchDecisionCount,
      fewerThanThreePitchClassDuration,
      jointMoveCount,
      parallelPerfectCount,
      dropoutParity: true,
      upperLowerSpreadSemitones: spreads,
    },
  };
}

function lockRequiresHarmony(prepared: PreparedWagLifecycle): boolean {
  return prepared.locks.activity.some((lock) => lock.activity.state !== "rest")
    || prepared.locks.anchor.length > 0
    || prepared.locks.solver.length > 0
    || prepared.locks.intent.some((lock) => lock.kind === "placement-role" || (lock.kind === "texture" && lock.textureId !== "UNISON"));
}

function ordering(
  presetId: WagLifecycleInput["effectiveConfig"]["presetId"],
  roleTupleByCandidateId: Readonly<Record<string, readonly number[]>>,
  trackOrdinalById: Readonly<Record<string, number>>,
  preferredCandidateId: string | undefined,
  left: ArrangementCandidate,
  right: ArrangementCandidate,
): number {
  const status = (left.candidateStatus === "complete" ? 0 : 1) - (right.candidateStatus === "complete" ? 0 : 1);
  if (status !== 0) return status;
  const leftTracks = Object.keys(left.generatedEventsByTrack).sort((a, b) => trackOrdinalById[a] - trackOrdinalById[b]);
  const rightTracks = Object.keys(right.generatedEventsByTrack).sort((a, b) => trackOrdinalById[a] - trackOrdinalById[b]);
  const preference = (candidate: ArrangementCandidate, tracks: readonly string[]) => candidate.id === preferredCandidateId
    ? 0
    : tracks.length === 2 && presetId !== "simple"
      ? 1
      : tracks.length === 1 ? 2 : 3;
  const preferred = preference(left, leftTracks) - preference(right, rightTracks);
  if (preferred !== 0) return preferred;
  if (leftTracks.length !== rightTracks.length) return leftTracks.length - rightTracks.length;
  for (let index = 0; index < Math.max(leftTracks.length, rightTracks.length); index += 1) {
    const ordinalDifference = (trackOrdinalById[leftTracks[index]] ?? -1) - (trackOrdinalById[rightTracks[index]] ?? -1);
    if (ordinalDifference !== 0) return ordinalDifference;
  }
  const leftRoles = roleTupleByCandidateId[left.id] ?? [];
  const rightRoles = roleTupleByCandidateId[right.id] ?? [];
  for (let index = 0; index < Math.max(leftRoles.length, rightRoles.length); index += 1) {
    if ((leftRoles[index] ?? -1) !== (rightRoles[index] ?? -1)) return (leftRoles[index] ?? -1) - (rightRoles[index] ?? -1);
  }
  return left.contentDigest.localeCompare(right.contentDigest);
}

export async function assembleWagGeneration(
  input: WagLifecycleInput,
  intentPlan: ArrangementIntentPlan,
  activityPlan: ArrangementActivityPlan,
  anchorPlan: ArrangementAnchorPlan,
  solved: WagLocalSolverOutput,
): Promise<WagGenerationAssembly> {
  const preparedResult = await prepareWagLifecycle(input);
  if (preparedResult.status !== "complete") throw new RangeError("WAG_PREPARATION_BLOCKED");
  const prepared = preparedResult.value;
  const accompanimentConfig = await loadAccompanimentConfig();
  const ordinals = candidateOrdinals(prepared, anchorPlan);
  const generationInputDigest = await digestGenerationInput({
    anchorPlanDigest: anchorPlan.anchorPlanDigest,
    effectiveConfigDigest: input.effectiveConfig.digest,
    presetProfileVersion: input.effectiveConfig.presetProfileVersion,
    presetProfileDigest: input.effectiveConfig.presetProfileDigest,
    locks: prepared.locks.solver,
    solverVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.solverVersion,
    assemblerVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.assemblerVersion,
    validatorVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.validatorVersion,
    metricsVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.metricsVersion,
    candidateProjectionVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.candidateProjectionVersion,
    solverConfigDigest: prepared.authority.wagOwnedConfigDigests.solverConfigDigest,
    assemblerConfigDigest: prepared.authority.wagOwnedConfigDigests.assemblerConfigDigest,
    validatorConfigDigest: prepared.authority.wagOwnedConfigDigests.validatorConfigDigest,
    metricConfigDigest: prepared.authority.wagOwnedConfigDigests.metricConfigDigest,
    diagnosticRegistryVersion: prepared.authority.diagnostics.registryVersion,
    diagnosticRegistryDigest: prepared.authority.diagnostics.registryDigest,
  }, prepared.ordinals);
  const rejections: WagCandidateRejection[] = [];
  const marginals: WagMarginalAdmission[] = [];
  for (const track of solved.tracks.filter((candidate) => candidate.selectedByIntent)) {
    const role = prepared.phrases.map((phrase) => placementRoleFor(intentPlan, phrase.id, track.trackPlanId)).find((candidate) => candidate !== undefined);
    if (!role) continue;
    const metrics = marginalMetrics(prepared, track, role);
    if (!track.perceptible) {
      rejections.push({ scope: "marginal", reason: "OPTIONAL_MARGINAL_NOT_PERCEPTIBLE", trackPlanIds: [track.trackPlanId] });
      continue;
    }
    // Required H1 coverage (WAG §23.2, §24.2): a one-track candidate is complete only when its track holds a role
    // in every H1-required phrase. The validator checks the same rule independently (`H1_ROLE_MISSING`).
    const missingRolePhraseCount = intentPlan.phraseIntents.filter((phrase) => phrase.harmonyExpectation === "H1-required"
      && !phrase.trackRoles.some((candidate) => candidate.trackPlanId === track.trackPlanId)).length;
    const candidateStatus = track.fullRequiredCoverage && missingRolePhraseCount === 0 ? "complete" : "partial";
    const diagnostics = candidateStatus === "partial"
      ? await createDiagnostics([{
        code: "WAG_V1_PARTIAL_REQUIRED_COVERAGE",
        severity: "error",
        messageKo: "WAG_V1_PARTIAL_REQUIRED_COVERAGE",
        location: { trackPlanIds: [track.trackPlanId] },
        details: {
          missingRangeCount: track.decisions.filter((decision) => decision.activity.state === "rest" && decision.placementRole).length,
          ...(missingRolePhraseCount > 0 ? { missingPhraseCount: missingRolePhraseCount } : {}),
        },
      }], prepared.authority.diagnostics)
      : [];
    const candidate = await buildArrangementCandidate({
      presetId: input.effectiveConfig.presetId,
      candidateStatus,
      anchorPlanDigest: anchorPlan.anchorPlanDigest,
      effectiveConfigDigest: input.effectiveConfig.digest,
      presetProfileDigest: input.effectiveConfig.presetProfileDigest,
      effectiveChordTimelineDigest: input.effectiveChordTimeline.digest,
      sourceLeadAtomizationDigest: input.sourceLeadAtomization.digest,
      tracks: [{ trackPlanId: track.trackPlanId, events: track.eventPayloads }],
      realizedAnchors: track.realizedAnchors,
      ordinals,
      metrics: fullSongMetrics(prepared, [track], diagnostics, anchorPlan),
      diagnostics,
      canonicalPathKey: candidatePathKey([track], ordinals),
    });
    marginals.push({ track, placementRole: role, candidateStatus, lasiPass: true, metrics, candidate });
  }
  if (marginals.length === 0 && prepared.assignedTracks.length > 0 && input.effectiveConfig.maxHarmonyTracks > 0) {
    const eligible = input.sourceLeadAtomization.atoms.filter((atom) => {
      if (!atom.pitch) return false;
      const span = input.effectiveChordTimeline.spans.find((candidate) =>
        comparePositions(candidate.range.start, atom.range.start) <= 0
        && comparePositions(atom.range.end, candidate.range.end) <= 0);
      return span?.parseResult.status === "ok";
    });
    if (eligible.length === 1
      && compareFractions(rangeDuration(eligible[0].range, prepared.measureDurations), primaryPulseAt(prepared, eligible[0].range.start)) < 0) {
      rejections.push(...prepared.assignedTracks.map((assigned): WagCandidateRejection => ({
        scope: "marginal",
        reason: "OPTIONAL_MARGINAL_NOT_PERCEPTIBLE",
        trackPlanIds: [assigned.trackPlan.id],
      })));
    }
  }
  marginals.sort(h1Compare);
  const expectationRequired = intentPlan.phraseIntents.some((phrase) => phrase.harmonyExpectation === "H1-required");
  const leadOnlyDiagnostics = expectationRequired
    ? await createDiagnostics([{
      code: "WAG_V1_PARTIAL_REQUIRED_COVERAGE",
      severity: "error",
      messageKo: "WAG_V1_PARTIAL_REQUIRED_COVERAGE",
      details: { missingPhraseCount: intentPlan.phraseIntents.filter((phrase) => phrase.harmonyExpectation === "H1-required").length },
    }], prepared.authority.diagnostics)
    : [];
  const leadOnly = await buildArrangementCandidate({
    presetId: input.effectiveConfig.presetId,
    candidateStatus: expectationRequired ? "partial" : "complete",
    anchorPlanDigest: anchorPlan.anchorPlanDigest,
    effectiveConfigDigest: input.effectiveConfig.digest,
    presetProfileDigest: input.effectiveConfig.presetProfileDigest,
    effectiveChordTimelineDigest: input.effectiveChordTimeline.digest,
    sourceLeadAtomizationDigest: input.sourceLeadAtomization.digest,
    tracks: [],
    realizedAnchors: [],
    ordinals,
    metrics: fullSongMetrics(prepared, [], leadOnlyDiagnostics, anchorPlan),
    diagnostics: leadOnlyDiagnostics,
    canonicalPathKey: "wag1-phrase-v1|tx=0",
  });
  const candidates: ArrangementCandidate[] = [leadOnly, ...marginals.flatMap((marginal) => marginal.candidate ? [marginal.candidate] : [])];
  const upper = marginals.find((marginal) => marginal.placementRole === "upper" && marginal.candidateStatus === "complete");
  const lower = marginals.find((marginal) => marginal.placementRole === "lower" && marginal.candidateStatus === "complete");
  let pairMetrics: WagPairMetrics | undefined;
  let pairCandidate: ArrangementCandidate | undefined;
  if (input.effectiveConfig.presetId !== "simple" && upper && lower) {
    const screen = pairScreen(prepared, upper, lower);
    if (screen.accepted) {
      const pairTracks = [upper.track, lower.track].sort((left, right) => left.trackOrdinal - right.trackOrdinal);
      const pair = await buildArrangementCandidate({
        presetId: input.effectiveConfig.presetId,
        candidateStatus: "complete",
        anchorPlanDigest: anchorPlan.anchorPlanDigest,
        effectiveConfigDigest: input.effectiveConfig.digest,
        presetProfileDigest: input.effectiveConfig.presetProfileDigest,
        effectiveChordTimelineDigest: input.effectiveChordTimeline.digest,
        sourceLeadAtomizationDigest: input.sourceLeadAtomization.digest,
        tracks: pairTracks.map((track) => ({ trackPlanId: track.trackPlanId, events: track.eventPayloads })),
        realizedAnchors: pairTracks.flatMap((track) => track.realizedAnchors),
        ordinals,
        metrics: fullSongMetrics(prepared, pairTracks, [], anchorPlan),
        diagnostics: [],
        canonicalPathKey: candidatePathKey(pairTracks, ordinals),
      });
      if (!immutableTrackProjectionEqual(upper.track, pairTracks.find((track) => track.trackPlanId === upper.track.trackPlanId)!)
        || !immutableTrackProjectionEqual(lower.track, pairTracks.find((track) => track.trackPlanId === lower.track.trackPlanId)!)) {
        throw new RangeError("WAG_V1_DROPOUT_PROJECTION_MISMATCH");
      }
      candidates.push(pair);
      pairCandidate = pair;
      pairMetrics = screen.metrics;
    } else {
      rejections.push({ scope: "pair", reason: "OPTIONAL_PAIR_LASI_REJECTED", trackPlanIds: [upper.track.trackPlanId, lower.track.trackPlanId] });
    }
  }
  if (input.effectiveConfig.presetId !== "simple" && input.effectiveConfig.maxHarmonyTracks === 2 && !pairMetrics) {
    const bestComplete = marginals.find((marginal) => marginal.candidateStatus === "complete");
    if (bestComplete) rejections.push({ scope: "pair", reason: "OPTIONAL_PAIR_DEGRADED_TO_SINGLE", trackPlanIds: [bestComplete.track.trackPlanId] });
  }
  const bestMarginal = marginals.find((marginal) => marginal.candidate !== undefined)?.candidate;
  const preferredCandidateId = pairCandidate?.id ?? bestMarginal?.id ?? (!expectationRequired ? leadOnly.id : undefined);
  const roleTupleByCandidateId = Object.fromEntries(candidates.map((candidate) => {
    const includedTracks = new Set(Object.keys(candidate.generatedEventsByTrack));
    const tuple = intentPlan.phraseIntents.flatMap((phrase) => phrase.trackRoles
      .filter((role) => includedTracks.has(role.trackPlanId))
      .slice()
      .sort((left, right) => prepared.ordinals.trackOrdinalById[left.trackPlanId] - prepared.ordinals.trackOrdinalById[right.trackPlanId])
      .map((role) => ROLE_ORDINAL[role.placementRole]));
    return [candidate.id, tuple];
  }));
  candidates.sort((left, right) => ordering(
    input.effectiveConfig.presetId,
    roleTupleByCandidateId,
    prepared.ordinals.trackOrdinalById,
    preferredCandidateId,
    left,
    right,
  ));
  const completeCandidates = candidates.filter((candidate) => candidate.candidateStatus === "complete");
  let status: ArrangementGenerationResult["status"] = completeCandidates.length > 0 ? "complete" : "partial";
  let resultCandidates: readonly ArrangementCandidate[] = candidates;
  let resultDiagnostics: readonly Diagnostic[] = [];
  if (completeCandidates.length === 0 && lockRequiresHarmony(prepared)) {
    status = "blocked";
    resultCandidates = [];
    resultDiagnostics = await createDiagnostics([{
      code: "GRAMMAR_BLOCKED",
      severity: "blocking",
      messageKo: "GRAMMAR_BLOCKED",
      details: { reason: "REQUIRED_LOCKED_HARMONY_UNAVAILABLE" },
    }], prepared.authority.diagnostics);
  }
  if (!validateGenerationResultState(status, resultCandidates, resultDiagnostics.some((entry) => prepared.authority.diagnostics.definitions[entry.code].blocksGeneration))) {
    throw new RangeError("GENERATION_RESULT_STATE_INVALID");
  }
  const result: ArrangementGenerationResult = {
    presetId: input.effectiveConfig.presetId,
    status,
    candidates: resultCandidates,
    diagnostics: resultDiagnostics,
    digests: {
      musicalSourceDigest: input.source.revisionDigest,
      effectiveChordTimelineDigest: input.effectiveChordTimeline.digest,
      sourceLeadAtomizationDigest: input.sourceLeadAtomization.digest,
      presetProfileDigest: input.effectiveConfig.presetProfileDigest,
      effectiveConfigDigest: input.effectiveConfig.digest,
      intentInputDigest: intentPlan.intentInputDigest,
      activityInputDigest: activityPlan.activityInputDigest,
      anchorInputDigest: anchorPlan.anchorInputDigest,
      generationInputDigest,
      intentPlanDigest: intentPlan.intentPlanDigest,
      activityPlanDigest: activityPlan.activityPlanDigest,
      anchorPlanDigest: anchorPlan.anchorPlanDigest,
    },
    configDigests: {
      grammarConfigDigest: prepared.authority.wagOwnedConfigDigests.grammarConfigDigest,
      plannerConfigDigest: prepared.authority.wagOwnedConfigDigests.plannerConfigDigest,
      activityPlannerConfigDigest: prepared.authority.wagOwnedConfigDigests.activityPlannerConfigDigest,
      anchorPlannerConfigDigest: prepared.authority.wagOwnedConfigDigests.anchorPlannerConfigDigest,
      solverConfigDigest: prepared.authority.wagOwnedConfigDigests.solverConfigDigest,
      assemblerConfigDigest: prepared.authority.wagOwnedConfigDigests.assemblerConfigDigest,
      validatorConfigDigest: prepared.authority.wagOwnedConfigDigests.validatorConfigDigest,
      metricConfigDigest: prepared.authority.wagOwnedConfigDigests.metricConfigDigest,
      accompanimentConfigDigest: accompanimentConfig.configDigest,
      diagnosticRegistryDigest: prepared.authority.diagnostics.registryDigest,
    },
    versions: { ...APPLICATION_ALGORITHM_VERSION_REGISTRY },
  };
  return {
    result,
    ...(resultCandidates[0] ? { defaultCandidateId: resultCandidates[0].id } : {}),
    marginals,
    ...(pairMetrics ? { pairMetrics } : {}),
    rejections,
  };
}
