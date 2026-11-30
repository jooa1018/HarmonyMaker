import type { ArrangementPresetId } from "../../domain/config";
import type { VocalPlacementRole } from "../../domain/performer";
import { pitchMidiNumber } from "../../domain/pitch";
import type { MusicalPosition } from "../../domain/time";
import {
  localDecisionsForPhrase,
  planWagActivity,
  planWagAnchor,
  planWagIntent,
  prepareWagLifecycle,
  rangeDuration,
  type WagLifecycleInput,
} from "../lifecycle";
import { realizeSourceChordTone } from "../source-chord-tones";
import { assembleWagGeneration } from "../pipeline";
import { solveWagLocally, type SolvedWagTrack } from "../solver";
import { validateWagAssembly } from "../validator";
import { buildRegressionInput } from "./build-input";
import {
  emptyPairStats,
  emptyStats,
  measure,
  measurePair,
  type PairStats,
  type RegressionRow,
  type Stats,
} from "./metrics";
import { REGRESSION_CONFIGS, REGRESSION_SONGS, type RegressionConfig, type RegressionSong } from "./songs";

const NATURAL_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const;

export interface RegressionCaseResult {
  readonly song: string;
  readonly config: string;
  readonly presetId: ArrangementPresetId;
  /** `localDecisionsForPhrase(prepared, phrase)` of every phrase in canonical order (no extra boundaries). */
  readonly rows: readonly RegressionRow[];
  /** Generated track ids in canonical ordinal order (`track:h1`, then `track:h2`). */
  readonly trackIds: readonly string[];
  /** Per generated track, the sounding MIDI number per row (null = rest). */
  readonly lines: Readonly<Record<string, readonly (number | null)[]>>;
  /** Intent placement role per phrase id and track id (absent = the track has no role in the phrase). */
  readonly rolesByPhrase: Readonly<Record<string, Readonly<Record<string, VocalPlacementRole | undefined>>>>;
  readonly solverTracks: readonly SolvedWagTrack[];
  readonly resultStatus: string;
  readonly validation: { readonly valid: boolean; readonly diagnosticCodes: readonly string[] };
}

export interface PooledRegression {
  /** Every line of every case. */
  readonly pooled: Stats;
  /** One-track cases (their line) plus the `track:h1` line of two-track cases. */
  readonly nonSecondary: Stats;
  /** The `track:h2` line of two-track cases. */
  readonly secondary: Stats;
  /** Harmony-to-harmony pair measures of two-track cases (a = `track:h1`, b = `track:h2`). */
  readonly pair: PairStats;
}

const positionKey = (position: MusicalPosition): string =>
  `${position.performanceMeasureIndex}:${position.offset.n}/${position.offset.d}`;

function stepFailure(stage: string, diagnostics: readonly { readonly code: string }[]): Error {
  return new Error(`regression stage ${stage} blocked: ${diagnostics.map((diagnostic) => diagnostic.code).join(",")}`);
}

export async function runRegressionInput(input: WagLifecycleInput, song: string, config: string): Promise<RegressionCaseResult> {
  const preparedResult = await prepareWagLifecycle(input);
  if (preparedResult.status !== "complete") throw stepFailure("prepare", preparedResult.diagnostics);
  const prepared = preparedResult.value;
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw stepFailure("intent", intent.diagnostics);
  const activity = await planWagActivity(input, intent.value);
  if (activity.status !== "complete") throw stepFailure("activity", activity.diagnostics);
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  if (anchor.status !== "complete") throw stepFailure("anchor", anchor.diagnostics);
  const solver = await solveWagLocally(input, intent.value, activity.value, anchor.value);
  if (solver.status !== "complete") throw stepFailure("solver", solver.diagnostics);
  const assembly = await assembleWagGeneration(input, intent.value, activity.value, anchor.value, solver.value);
  const validation = await validateWagAssembly(input, intent.value, activity.value, anchor.value, assembly.result);

  const rows: RegressionRow[] = [];
  const rowKeys: string[] = [];
  for (const phrase of prepared.phrases) {
    for (const decision of localDecisionsForPhrase(prepared, phrase)) {
      const chord = decision.chordSpan?.parseResult.status === "ok" ? decision.chordSpan.parseResult.chord : undefined;
      const duration = rangeDuration(decision.range, prepared.measureDurations);
      rows.push({
        leadMidi: decision.atom.pitch ? pitchMidiNumber(decision.atom.pitch) : null,
        chordPcs: chord
          ? chord.tones.flatMap((tone) => {
            const realized = realizeSourceChordTone(chord.root, tone);
            return realized ? [(NATURAL_SEMITONE[realized.step] + realized.alter + 12) % 12] : [];
          })
          : null,
        beats: duration.n / duration.d,
        phraseId: phrase.id,
      });
      rowKeys.push(positionKey(decision.range.start));
    }
  }
  const lines: Record<string, (number | null)[]> = {};
  for (const track of solver.value.tracks) {
    const byStart = new Map(track.decisions.map((decision) => [positionKey(decision.range.start), decision]));
    lines[track.trackPlanId] = rowKeys.map((key) => {
      const decision = byStart.get(key);
      if (!decision) throw new Error(`regression track ${track.trackPlanId} has no solver decision at ${key}`);
      return decision.selectedPitch ? pitchMidiNumber(decision.selectedPitch) : null;
    });
  }
  const rolesByPhrase: Record<string, Record<string, VocalPlacementRole | undefined>> = {};
  for (const phraseIntent of intent.value.phraseIntents) {
    rolesByPhrase[phraseIntent.phraseId] = Object.fromEntries(
      prepared.assignedTracks.map((assigned) => [
        assigned.trackPlan.id,
        phraseIntent.trackRoles.find((role) => role.trackPlanId === assigned.trackPlan.id)?.placementRole,
      ]),
    );
  }
  return {
    song,
    config,
    presetId: input.effectiveConfig.presetId,
    rows,
    trackIds: prepared.assignedTracks.map((assigned) => assigned.trackPlan.id),
    lines,
    rolesByPhrase,
    solverTracks: solver.value.tracks,
    resultStatus: assembly.result.status,
    validation: { valid: validation.valid, diagnosticCodes: validation.diagnostics.map((diagnostic) => diagnostic.code) },
  };
}

export async function runRegressionCase(
  song: RegressionSong,
  config: RegressionConfig,
  presetId: ArrangementPresetId,
): Promise<RegressionCaseResult> {
  return runRegressionInput(await buildRegressionInput(song, config, presetId), song.name, config.id);
}

/** All 25 corpus cases (5 songs x 5 voicing configurations) in the order of the design's Appendix B. */
export async function runRegressionCorpus(presetId: ArrangementPresetId): Promise<readonly RegressionCaseResult[]> {
  const results: RegressionCaseResult[] = [];
  for (const song of REGRESSION_SONGS) {
    for (const config of REGRESSION_CONFIGS) results.push(await runRegressionCase(song, config, presetId));
  }
  return results;
}

export function poolRegression(cases: readonly RegressionCaseResult[]): PooledRegression {
  const pooled = emptyStats();
  const nonSecondary = emptyStats();
  const secondary = emptyStats();
  const pair = emptyPairStats();
  for (const result of cases) {
    result.trackIds.forEach((trackId, trackIndex) => {
      const line = result.lines[trackId];
      measure(result.rows, line, pooled);
      measure(result.rows, line, trackIndex === 1 ? secondary : nonSecondary);
    });
    if (result.trackIds.length === 2) {
      measurePair(result.rows, result.lines[result.trackIds[0]], result.lines[result.trackIds[1]], pair);
    }
  }
  return { pooled, nonSecondary, secondary, pair };
}
