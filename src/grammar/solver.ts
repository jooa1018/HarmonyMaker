import type { ChordToneSpec } from "../domain/chord/model";
import { createDiagnostics, type Diagnostic } from "../domain/diagnostics";
import { compareFractions } from "../domain/fraction";
import type { AnchorLock, PitchLock } from "../domain/locks";
import { findPitchAnchorConflicts } from "../domain/locks";
import type {
  ArrangementActivityPlan,
  ArrangementAnchorPlan,
  ArrangementIntentPlan,
  HarmonyAnchorDirective,
  NonChordTonePlan,
  PhraseAnchorPlan,
  StageExecutionResult,
  VoiceActivityDirective,
} from "../domain/plans";
import { pitchMidiNumber, type SpelledPitch } from "../domain/pitch";
import type {
  GeneratedVoiceEventPayload,
  RealizedHarmonyAnchor,
} from "../domain/generation/model";
import { comparePositions, compareRanges, type MusicalRange } from "../domain/time";
import type { VocalPlacementRole } from "../domain/performer";
import {
  deriveAnchorPlanning,
  performerForTrack,
  planPhraseTracks,
  prepareWagLifecycle,
  primaryPulseAt,
  rangeDuration,
  wagAnchorAuthorityMatches,
  type DerivedAnchorPhrase,
  type DerivedAnchorTrack,
  type PhraseTail,
  type TrackPhraseSpec,
  type WagLifecycleInput,
  type WagLocalDecision,
} from "./lifecycle";
import { classifyNct, type CandidateFilter, type PlannerCandidate, type PlannerCandidateKind } from "./phrase-planner";

export interface SolvedWagDecision {
  readonly phraseId: string;
  readonly sectionOccurrenceId: string;
  readonly trackPlanId: string;
  readonly placementRole?: VocalPlacementRole;
  readonly range: MusicalRange;
  readonly activity: VoiceActivityDirective;
  readonly leadAtomId: string;
  readonly chordSpanId?: string;
  readonly leadPitch: SpelledPitch | null;
  readonly lyricTokenIds: readonly string[];
  readonly originDirectiveId?: string;
  /** Source chord tone of a CHORD_TONE decision (absent for generated NCT decisions). */
  readonly selectedTone?: ChordToneSpec;
  readonly selectedPitch?: SpelledPitch;
  readonly candidateKind?: PlannerCandidateKind;
  /** Planner node cost of the selected candidate (non-persistent). */
  readonly nodeCost?: number;
  /** Planner transition cost into the selected candidate from the previous decision of its run (non-persistent). */
  readonly incomingTransitionCost?: number;
  /** NonChordTonePlan of a generated NCT decision. */
  readonly originNctPlanId?: string;
  /** Candidates of the decision's planner lattice layer before Solver restrictions. */
  readonly exhaustiveCandidateCount: number;
}

export interface SolvedWagTrack {
  readonly trackPlanId: string;
  readonly trackOrdinal: 1 | 2;
  readonly selectedByIntent: boolean;
  readonly decisions: readonly SolvedWagDecision[];
  readonly eventPayloads: readonly GeneratedVoiceEventPayload[];
  readonly realizedAnchors: readonly RealizedHarmonyAnchor[];
  readonly perceptible: boolean;
  readonly fullRequiredCoverage: boolean;
  readonly realizedPitchByAnchorLockId: Readonly<Record<string, SpelledPitch>>;
}

export interface WagLocalSolverOutput {
  readonly tracks: readonly SolvedWagTrack[];
  /** Number of generated-NCT plans of the Anchor plan. */
  readonly generatedNctPlanCount: number;
}

function samePosition(left: Parameters<typeof comparePositions>[0], right: Parameters<typeof comparePositions>[1]): boolean {
  return comparePositions(left, right) === 0;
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

function directiveAt(
  phraseAnchor: PhraseAnchorPlan,
  trackPlanId: string,
  decision: WagLocalDecision,
): HarmonyAnchorDirective | undefined {
  return phraseAnchor.anchorDirectives
    .find((directive) => directive.trackPlanId === trackPlanId && samePosition(directive.position, decision.range.start));
}

function pitchLocksAt(
  locks: readonly PitchLock[],
  phraseId: string,
  trackPlanId: string,
  decision: WagLocalDecision,
): readonly PitchLock[] {
  return locks.filter((lock) => lock.phraseId === phraseId
    && lock.trackPlanId === trackPlanId && samePosition(lock.position, decision.range.start));
}

function anchorLockAt(
  locks: readonly AnchorLock[],
  phraseId: string,
  trackPlanId: string,
  decision: WagLocalDecision,
): AnchorLock | undefined {
  return locks.find((lock) => lock.phraseId === phraseId
    && lock.trackPlanId === trackPlanId && samePosition(lock.position, decision.range.start));
}

function diagnostic(
  code: Diagnostic["code"],
  phraseId: string,
  details: Readonly<Record<string, string | number | boolean>>,
): Omit<Diagnostic, "id"> {
  return { code, severity: "blocking", messageKo: code, location: { phraseId }, details };
}

function parityMismatch(phraseId: string, trackPlanId: string, reason: string): Omit<Diagnostic, "id"> {
  return diagnostic("WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH", phraseId, { stage: "solver", trackPlanId, reason });
}

function withTies(events: readonly GeneratedVoiceEventPayload[]): readonly GeneratedVoiceEventPayload[] {
  const result = events.map((event) => ({ ...event })) as GeneratedVoiceEventPayload[];
  for (let index = 1; index < result.length; index += 1) {
    const previous = result[index - 1];
    const current = result[index];
    if (previous.kind !== "note" || current.kind !== "note"
      || !samePosition(previous.range.end, current.range.start)
      || current.lyricTokenIds.length > 0
      || !samePitch(previous.pitch, current.pitch)) continue;
    result[index - 1] = { ...previous, tieStart: true };
    result[index] = { ...current, tieStop: true };
  }
  return result;
}

function isChordEligible(decision: WagLocalDecision): boolean {
  return decision.atom.pitch !== null && decision.chordSpan?.parseResult.status === "ok";
}

/** Whether the persisted directive (and NonChordTonePlan) is exactly the node the Anchor planning re-derives (design §3.5). */
function directiveMatchesDerivedNode(
  derived: DerivedAnchorPhrase,
  track: DerivedAnchorTrack,
  index: number,
  directive: HarmonyAnchorDirective,
  phraseAnchor: PhraseAnchorPlan,
): boolean {
  const node = track.plan.nodes[index];
  const decision = derived.decisions[index];
  if (!node || !decision.chordSpan) return false;
  const candidate = node.candidate;
  if (candidate.kind === "CHORD_TONE") {
    return directive.kind === "chord-tone"
      && directive.chordSpanId === decision.chordSpan.id
      && candidate.tone !== undefined
      && toneEqual(directive.selectedTone, candidate.tone);
  }
  if (directive.kind !== "planned-nct" || !candidate.nct) return false;
  const plan: NonChordTonePlan | undefined = phraseAnchor.nctPlans.find((item) => item.id === directive.nctPlanId);
  const previous = track.plan.nodes[index - 1];
  const next = track.plan.nodes[index + 1];
  const previousDecision = derived.decisions[index - 1];
  const nextDecision = derived.decisions[index + 1];
  if (!plan || (plan.kind !== "passing" && plan.kind !== "neighbor") || !previous || !next || !previousDecision || !nextDecision?.chordSpan) return false;
  const expected = classifyNct(previous.candidate.midi, candidate.midi, next.candidate.midi);
  const preparation = phraseAnchor.anchorDirectives.find((item) => item.id === plan.preparationDirectiveId);
  const resolution = phraseAnchor.anchorDirectives.find((item) => item.id === plan.resolutionDirectiveId);
  return directive.contextChordSpanId === decision.chordSpan.id
    && plan.trackPlanId === track.trackPlanId
    && samePosition(plan.position, decision.range.start)
    && plan.contextChordSpanId === decision.chordSpan.id
    && plan.targetChordSpanId === nextDecision.chordSpan.id
    && plan.kind === expected.kind
    && plan.direction === expected.direction
    && plan.vocabulary === candidate.nct.vocabulary
    && plan.leadIntervalClass === candidate.nct.leadIntervalClass
    && plan.pitchClass.step === candidate.pitch.step
    && plan.pitchClass.alter === candidate.pitch.alter
    && preparation?.kind === "chord-tone"
    && preparation.trackPlanId === track.trackPlanId
    && samePosition(preparation.position, previousDecision.range.start)
    && resolution?.kind === "chord-tone"
    && resolution.trackPlanId === track.trackPlanId
    && samePosition(resolution.position, nextDecision.range.start)
    && samePosition(plan.resolutionDeadline, nextDecision.range.start);
}

/** The Solver's tone restriction: the lattice keeps only the Anchor-owned tone (every octave) or the one NCT pitch. */
function restrictionFor(directive: HarmonyAnchorDirective, phraseAnchor: PhraseAnchorPlan): CandidateFilter | undefined {
  if (directive.kind === "chord-tone") {
    const tone = directive.selectedTone;
    return (candidate: PlannerCandidate) => candidate.kind === "CHORD_TONE" && candidate.tone !== undefined && toneEqual(candidate.tone, tone);
  }
  if (directive.kind !== "planned-nct") return undefined;
  const plan = phraseAnchor.nctPlans.find((item) => item.id === directive.nctPlanId);
  if (!plan || (plan.kind !== "passing" && plan.kind !== "neighbor")) return undefined;
  return (candidate: PlannerCandidate) => candidate.kind !== "CHORD_TONE"
    && candidate.nct?.vocabulary === plan.vocabulary
    && candidate.pitch.step === plan.pitchClass.step
    && candidate.pitch.alter === plan.pitchClass.alter;
}

function compareLocks(left: PitchLock, right: PitchLock): number {
  return comparePositions(left.position, right.position) || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
}

export async function solveWagLocally(
  input: WagLifecycleInput,
  intentPlan: ArrangementIntentPlan,
  activityPlan: ArrangementActivityPlan,
  anchorPlan: ArrangementAnchorPlan,
): Promise<StageExecutionResult<WagLocalSolverOutput>> {
  const preparedResult = await prepareWagLifecycle(input);
  if (preparedResult.status === "blocked") return preparedResult;
  const prepared = preparedResult.value;
  if (!await wagAnchorAuthorityMatches(prepared, intentPlan, activityPlan, anchorPlan)
    || anchorPlan.phraseAnchorPlans.some((phrase) =>
      phrase.anchorDirectives.some((directive) => directive.kind !== "chord-tone" && directive.kind !== "planned-nct"))) {
    return {
      status: "blocked",
      diagnostics: await createDiagnostics([
        diagnostic("ALGORITHM_CONFIG_MISMATCH", input.source.phraseRegions[0]?.id ?? "none", { stage: "solver", reason: "ANCHOR_PLAN_INVALID" }),
      ], prepared.authority.diagnostics),
    };
  }
  const rawDiagnostics: Omit<Diagnostic, "id">[] = [];
  const consumedPitchLockIds = new Set<string>();

  // Re-derive the Anchor planning from the same input (AnchorLocks included, PitchLocks excluded). Any difference
  // from the persisted Anchor plan is a parity mismatch and never silently re-toned (design §3.5 step 2).
  const derivation = deriveAnchorPlanning(prepared, intentPlan, activityPlan);
  for (const item of derivation.diagnostics) {
    rawDiagnostics.push(item.code === "STALE_REFERENCE"
      ? item
      : parityMismatch(item.location?.phraseId ?? "none", String(item.details?.trackPlanId ?? "none"), "ANCHOR_REDERIVATION_MISMATCH"));
  }

  interface TrackAccumulator {
    readonly decisions: SolvedWagDecision[];
    readonly eventPayloads: GeneratedVoiceEventPayload[];
    readonly realizedAnchors: RealizedHarmonyAnchor[];
    readonly realizedPitchByAnchorLockId: Record<string, SpelledPitch>;
    selectedByIntent: boolean;
    fullRequiredCoverage: boolean;
  }
  const accumulators = new Map<string, TrackAccumulator>(prepared.assignedTracks.map((assigned) => [assigned.trackPlan.id, {
    decisions: [],
    eventPayloads: [],
    realizedAnchors: [],
    realizedPitchByAnchorLockId: {},
    selectedByIntent: false,
    fullRequiredCoverage: true,
  }]));
  const tails = new Map<string, PhraseTail>();
  const trackPlanIds = prepared.assignedTracks.map((assigned) => assigned.trackPlan.id);

  for (const derived of derivation.phrases) {
    const phrase = derived.phrase;
    const phraseIntent = intentPlan.phraseIntents.find((candidate) => candidate.phraseId === phrase.id);
    const phraseAnchor = anchorPlan.phraseAnchorPlans.find((candidate) => candidate.phraseId === phrase.id);
    if (!phraseIntent || !phraseAnchor) {
      for (const assigned of prepared.assignedTracks) {
        rawDiagnostics.push(diagnostic("STALE_REFERENCE", phrase.id, { stage: "solver", trackPlanId: assigned.trackPlan.id }));
      }
      continue;
    }
    const directivesByTrack = new Map<string, (HarmonyAnchorDirective | undefined)[]>();
    const pitchLocksByTrack = new Map<string, (PitchLock | undefined)[]>();
    const specs: TrackPhraseSpec[] = [];
    for (const track of derived.tracks) {
      const trackPlanId = track.trackPlanId;
      const directives = derived.decisions.map(() => undefined as HarmonyAnchorDirective | undefined);
      const pitchLocks = derived.decisions.map(() => undefined as PitchLock | undefined);
      const restrict: (CandidateFilter | undefined)[] = derived.decisions.map(() => undefined);
      const sounding = derived.decisions.map(() => false);
      derived.decisions.forEach((decision, index) => {
        const activity = track.activities[index] ?? { state: "rest" as const };
        const directive = directiveAt(phraseAnchor, trackPlanId, decision);
        if (activity.state !== "independent-note") {
          if (directive) rawDiagnostics.push(parityMismatch(phrase.id, trackPlanId, "ANCHOR_ON_REST"));
          return;
        }
        if (!track.role || !derived.planner[index] || !directive) {
          rawDiagnostics.push(parityMismatch(phrase.id, trackPlanId, "ANCHOR_DIRECTIVE_MISSING"));
          return;
        }
        if (!track.sounding[index]) return;
        if (!directiveMatchesDerivedNode(derived, track, index, directive, phraseAnchor)) {
          rawDiagnostics.push(parityMismatch(phrase.id, trackPlanId, "ANCHOR_REDERIVATION_MISMATCH"));
          return;
        }
        const locks = pitchLocksAt(prepared.locks.solver, phrase.id, trackPlanId, decision);
        locks.forEach((lock) => consumedPitchLockIds.add(lock.id));
        if (locks.length > 1) {
          rawDiagnostics.push(diagnostic("STAGE_LOCK_SCOPE_INVALID", phrase.id, { stage: "solver", reason: "MULTIPLE_PITCH_LOCKS", trackPlanId }));
          return;
        }
        directives[index] = directive;
        pitchLocks[index] = locks[0];
        restrict[index] = restrictionFor(directive, phraseAnchor);
        sounding[index] = true;
      });
      directivesByTrack.set(trackPlanId, directives);
      pitchLocksByTrack.set(trackPlanId, pitchLocks);
      if (track.role !== undefined) {
        specs.push({
          trackPlanId,
          role: track.role,
          performer: performerForTrack(prepared, trackPlanId),
          sounding,
          planner: derived.planner,
          anchorToneLocks: track.anchorLocks.map((lock) => lock?.kind === "anchor-chord-tone" ? lock.selectedTone : undefined),
          pitchLocks: pitchLocks.map((lock) => lock?.pitch),
          restrict,
          relaxOnFailure: "pitch-locks",
        });
      }
    }
    // Tone-restricted octave DP: the upper-role track first, the lower-role track conditioned on the materialized
    // upper path, entry continuity from the materialized previous phrase (design §3.5 steps 3-5).
    const plans = planPhraseTracks(prepared, derived.decisions, specs, tails, true);
    for (const track of derived.tracks) {
      const trackPlanId = track.trackPlanId;
      const plan = plans.get(trackPlanId);
      const accumulator = accumulators.get(trackPlanId) as TrackAccumulator;
      const directives = directivesByTrack.get(trackPlanId) as (HarmonyAnchorDirective | undefined)[];
      const pitchLocks = pitchLocksByTrack.get(trackPlanId) as (PitchLock | undefined)[];
      const role = track.role;
      if (role) accumulator.selectedByIntent = true;
      for (const failure of plan?.failures ?? []) {
        const locksInRun = pitchLocks.slice(failure.start, failure.end + 1)
          .filter((lock): lock is PitchLock => lock !== undefined)
          .sort(compareLocks);
        if (failure.feasibleWithoutLocks && locksInRun.length > 0) {
          rawDiagnostics.push(diagnostic("STAGE_LOCK_SCOPE_INVALID", phrase.id, {
            stage: "solver", lockId: locksInRun[0].id, reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE",
          }));
        } else {
          rawDiagnostics.push(parityMismatch(phrase.id, trackPlanId, "ANCHOR_TONE_NOT_REALIZABLE"));
        }
      }
      const phraseEvents: GeneratedVoiceEventPayload[] = [];
      derived.decisions.forEach((decision, index) => {
        const activity = track.activities[index] ?? { state: "rest" as const };
        if (activity.state !== "independent-note") {
          if (role && phraseIntent.harmonyExpectation === "H1-required" && isChordEligible(decision)) accumulator.fullRequiredCoverage = false;
          phraseEvents.push({ kind: "rest", range: decision.range });
          accumulator.decisions.push({
            phraseId: phrase.id,
            sectionOccurrenceId: phrase.sectionOccurrenceId,
            trackPlanId,
            ...(role ? { placementRole: role } : {}),
            range: decision.range,
            activity,
            leadAtomId: decision.atom.id,
            ...(decision.chordSpan ? { chordSpanId: decision.chordSpan.id } : {}),
            leadPitch: decision.atom.pitch,
            lyricTokenIds: [],
            exhaustiveCandidateCount: 0,
          });
          return;
        }
        const node = plan?.nodes[index];
        const directive = directives[index];
        const derivedNode = track.plan.nodes[index];
        if (!node || !directive || !derivedNode || !decision.atom.pitch || !decision.chordSpan) return;
        const candidate = node.candidate;
        const chordTone = candidate.kind === "CHORD_TONE";
        phraseEvents.push({
          kind: "note",
          range: decision.range,
          pitch: candidate.pitch,
          tieStart: false,
          tieStop: false,
          lyricTokenIds: decision.lyricTokenIds,
          source: chordTone ? "anchor" : "planned-nct",
          originDirectiveId: directive.id,
        });
        // Every generated note, NCT included, owns exactly one RealizedHarmonyAnchor (design D32).
        accumulator.realizedAnchors.push({
          directiveId: directive.id,
          trackPlanId,
          position: decision.range.start,
          pitch: candidate.pitch,
        });
        const anchorLock = anchorLockAt(prepared.locks.anchor, phrase.id, trackPlanId, decision);
        if (anchorLock) accumulator.realizedPitchByAnchorLockId[anchorLock.id] = candidate.pitch;
        if (prepared.locks.solver.length === 0
          && (!samePitch(candidate.pitch, derivedNode.candidate.pitch) || candidate.kind !== derivedNode.candidate.kind)) {
          rawDiagnostics.push(parityMismatch(phrase.id, trackPlanId, "OCTAVE_PATH_DIVERGENCE"));
        }
        accumulator.decisions.push({
          phraseId: phrase.id,
          sectionOccurrenceId: phrase.sectionOccurrenceId,
          trackPlanId,
          placementRole: role as VocalPlacementRole,
          range: decision.range,
          activity,
          leadAtomId: decision.atom.id,
          chordSpanId: decision.chordSpan.id,
          leadPitch: decision.atom.pitch,
          lyricTokenIds: decision.lyricTokenIds,
          originDirectiveId: directive.id,
          ...(chordTone && candidate.tone ? { selectedTone: candidate.tone } : {}),
          selectedPitch: candidate.pitch,
          candidateKind: candidate.kind,
          nodeCost: node.nodeCost,
          incomingTransitionCost: node.incomingTransitionCost,
          ...(directive.kind === "planned-nct" ? { originNctPlanId: directive.nctPlanId } : {}),
          exhaustiveCandidateCount: derivedNode.candidateCount,
        });
      });
      accumulator.eventPayloads.push(...withTies(phraseEvents));
    }
    for (const trackPlanId of trackPlanIds) {
      const tail = plans.get(trackPlanId)?.tail;
      if (tail) tails.set(trackPlanId, tail);
      else tails.delete(trackPlanId);
    }
  }

  const tracks: SolvedWagTrack[] = prepared.assignedTracks.map((assigned) => {
    const accumulator = accumulators.get(assigned.trackPlan.id) as TrackAccumulator;
    const conflicts = findPitchAnchorConflicts(prepared.locks.anchor, prepared.locks.solver, accumulator.realizedPitchByAnchorLockId);
    if (conflicts.length > 0) {
      rawDiagnostics.push(diagnostic("STAGE_LOCK_SCOPE_INVALID", prepared.phrases[0]?.id ?? "none", { stage: "solver", reason: "POST_PITCH_LOCK_CONFLICT", conflictCount: conflicts.length }));
    }
    const soundingDecisions = accumulator.decisions.filter((decision) => decision.selectedPitch !== undefined);
    const perceptible = soundingDecisions.length >= 2 || soundingDecisions.some((decision) =>
      compareFractions(rangeDuration(decision.range, prepared.measureDurations), primaryPulseAt(prepared, decision.range.start)) >= 0);
    return {
      trackPlanId: assigned.trackPlan.id,
      trackOrdinal: assigned.trackPlan.canonicalOrdinal,
      selectedByIntent: accumulator.selectedByIntent,
      decisions: accumulator.decisions.sort((left, right) => compareRanges(left.range, right.range)),
      eventPayloads: accumulator.eventPayloads,
      realizedAnchors: accumulator.realizedAnchors.sort((left, right) => comparePositions(left.position, right.position)),
      perceptible,
      fullRequiredCoverage: accumulator.fullRequiredCoverage,
      realizedPitchByAnchorLockId: accumulator.realizedPitchByAnchorLockId,
    };
  });
  for (const lock of prepared.locks.solver) {
    if (!consumedPitchLockIds.has(lock.id)) rawDiagnostics.push(diagnostic("STAGE_LOCK_SCOPE_INVALID", lock.phraseId, {
      stage: "solver", lockId: lock.id, reason: "LOCK_TARGET_NOT_MATERIALIZED",
    }));
  }
  if (rawDiagnostics.length > 0) {
    return { status: "blocked", diagnostics: await createDiagnostics(rawDiagnostics, prepared.authority.diagnostics) };
  }
  return {
    status: "complete",
    value: {
      tracks,
      generatedNctPlanCount: anchorPlan.phraseAnchorPlans.reduce((count, phrase) => count + phrase.nctPlans.length, 0),
    },
    diagnostics: [],
  };
}

export function trackProjectionWithoutWrapperIds(track: SolvedWagTrack): object {
  return {
    trackOrdinal: track.trackOrdinal,
    events: track.eventPayloads,
    realizedAnchors: track.realizedAnchors.map((anchor) => ({
      position: anchor.position,
      pitch: anchor.pitch,
    })),
  };
}

export function immutableTrackProjectionEqual(left: SolvedWagTrack, right: SolvedWagTrack): boolean {
  return JSON.stringify(trackProjectionWithoutWrapperIds(left)) === JSON.stringify(trackProjectionWithoutWrapperIds(right));
}

export function soundingMidi(decision: SolvedWagDecision): number | undefined {
  return decision.selectedPitch ? pitchMidiNumber(decision.selectedPitch) : undefined;
}
