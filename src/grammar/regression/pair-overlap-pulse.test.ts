import { describe, expect, it } from "vitest";

import { buildArrangementCandidate } from "../../domain/generation/candidate";
import type { ArrangementCandidate } from "../../domain/generation/model";
import { fraction } from "../../domain/fraction";
import type { ArrangementActivityPlan, ArrangementAnchorPlan, ArrangementIntentPlan } from "../../domain/plans";
import { pitchMidiNumber } from "../../domain/pitch";
import { comparePositions, compareRanges } from "../../domain/time";
import {
  planWagActivity,
  planWagAnchor,
  planWagIntent,
  type WagLifecycleInput,
} from "../lifecycle";
import { assembleWagGeneration, type WagGenerationAssembly } from "../pipeline";
import { solveWagLocally } from "../solver";
import {
  validateWagAssembly,
  validateWagCandidate,
  type WagAssemblyValidationReport,
  type WagCandidateValidationReport,
} from "../validator";
import { buildRegressionInput } from "./build-input";
import { REGRESSION_CONFIGS, type RegressionSong } from "./songs";

/**
 * Regression: WAG §18.3 item 9 ("pair overlap >= 1 primary pulse") was read two ways. The assembler accepted a pair
 * when one overlap decision lasted at least the pulse at its own start, or when the total overlap reached the pulse
 * at the first phrase's start; the validator blocked unless the total overlap reached the first phrase's pulse. In a
 * song that starts in 6/8 (pulse = dotted quarter) and overlaps only in 4/4 (pulse = quarter), the assembler formed a
 * pair that the validator rejected with `GRAMMAR_BLOCKED / PAIR_PERCEPTIBILITY`. Both sides now count the overlap in
 * local primary pulses: the sum over overlap decisions of duration / primary pulse at that decision's start, >= 1.
 */

const SOPRANO_TENOR = REGRESSION_CONFIGS.find((config) => config.id === "sop+tenor")!;

function mixedMeterSong(name: string, meters: RegressionSong["meters"], measures: readonly string[], chords: readonly string[]): RegressionSong {
  return { name, key: { step: "C", alter: 0, mode: "major" }, meters, measures, chords, phrases: [[0, 2]] };
}

/** 6/8 Lead rest, then 4/4: E4 for one quarter and F4 for one sixteenth. Overlap 5/4 quarters = 5/4 local pulses. */
const SIX_EIGHT_THEN_COMMON = mixedMeterSong("pair-overlap-68-then-44", ["6/8", "4/4"], ["r:3", "E4 F4:1/4 r:11/4"], ["C", "C@0 F@1"]);
/** 6/8 E4 for a dotted eighth (1/2 pulse), then 4/4 F4 for an eighth (1/2 pulse): exactly 1 local pulse. */
const EXACTLY_ONE_PULSE = mixedMeterSong("pair-overlap-exactly-one", ["6/8", "4/4"], ["r:3/2 E4:3/4 r:3/4", "F4:1/2 r:7/2"], ["C", "F"]);
/** As above with F4 for 7/16 of a quarter: 1/2 + 7/16 = 15/16 of a local pulse. */
const JUST_UNDER_ONE_PULSE = mixedMeterSong("pair-overlap-just-under-one", ["6/8", "4/4"], ["r:3/2 E4:3/4 r:3/4", "F4:7/16 r:57/16"], ["C", "F"]);
/** 4/4 Lead rest, then 6/8: E4 and F4 for an eighth each. Overlap 1 quarter = 2/3 of the 6/8 pulse. */
const COMMON_THEN_SIX_EIGHT = mixedMeterSong("pair-overlap-44-then-68", ["4/4", "6/8"], ["r:4", "E4:1/2 F4:1/2 r:2"], ["C", "C@0 F@1/2"]);

interface Generated {
  readonly input: WagLifecycleInput;
  readonly intent: ArrangementIntentPlan;
  readonly activity: ArrangementActivityPlan;
  readonly anchor: ArrangementAnchorPlan;
  readonly assembly: WagGenerationAssembly;
  readonly validation: WagAssemblyValidationReport;
}

async function generate(song: RegressionSong): Promise<Generated> {
  const input = await buildRegressionInput(song, SOPRANO_TENOR, "standard");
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
  return { input, intent: intent.value, activity: activity.value, anchor: anchor.value, assembly, validation };
}

function candidateShape(assembly: WagGenerationAssembly): readonly string[] {
  return assembly.result.candidates.map((candidate) =>
    `${Object.keys(candidate.generatedEventsByTrack).join("+") || "lead-only"}:${candidate.candidateStatus}`);
}

function reasons(report: WagAssemblyValidationReport | WagCandidateValidationReport): readonly string[] {
  return report.diagnostics.map((entry) => `${entry.code}:${String(entry.details?.reason ?? "")}`);
}

/** Sounding MIDI numbers per track in time order (`r` = rest). */
function lines(candidate: ArrangementCandidate): Readonly<Record<string, string>> {
  return Object.fromEntries(Object.entries(candidate.generatedEventsByTrack).map(([trackPlanId, events]) => [trackPlanId,
    [...events].sort((left, right) => compareRanges(left.range, right.range))
      .map((event) => event.kind === "note" ? String(pitchMidiNumber(event.pitch)) : "r").join(" ")]));
}

/**
 * The pair the assembler would form from the two complete marginals, built even when its pair screen declines, so the
 * validator's pair gate can be checked on exactly the same payload (WAG §19: a pair reuses the marginal events).
 */
async function pairOfMarginals(generated: Generated): Promise<ArrangementCandidate> {
  const { input, anchor, assembly } = generated;
  const tracks = [...assembly.marginals].sort((left, right) => left.track.trackOrdinal - right.track.trackOrdinal);
  expect(tracks.map((marginal) => marginal.candidateStatus)).toEqual(["complete", "complete"]);
  const trackOrdinalById = Object.fromEntries(input.trackPlans.map((track) => [track.id, track.kind === "source-lead" ? 0 : track.canonicalOrdinal]));
  const directives = anchor.phraseAnchorPlans.flatMap((phrase) => phrase.anchorDirectives).sort((left, right) =>
    comparePositions(left.position, right.position) || trackOrdinalById[left.trackPlanId] - trackOrdinalById[right.trackPlanId]);
  const lyricIds = input.source.sourceMeasures.flatMap((measure) => measure.lyricTokens.map((token) => token.id));
  return buildArrangementCandidate({
    presetId: input.effectiveConfig.presetId,
    candidateStatus: "complete",
    anchorPlanDigest: anchor.anchorPlanDigest,
    effectiveConfigDigest: input.effectiveConfig.digest,
    presetProfileDigest: input.effectiveConfig.presetProfileDigest,
    effectiveChordTimelineDigest: input.effectiveChordTimeline.digest,
    sourceLeadAtomizationDigest: input.sourceLeadAtomization.digest,
    tracks: tracks.map((marginal) => ({ trackPlanId: marginal.track.trackPlanId, events: marginal.track.eventPayloads })),
    realizedAnchors: tracks.flatMap((marginal) => marginal.track.realizedAnchors),
    ordinals: {
      trackOrdinalById,
      lyricOrdinalById: Object.fromEntries(lyricIds.map((id, ordinal) => [id, ordinal])),
      anchorDirectiveOrdinalById: Object.fromEntries(directives.map((directive, ordinal) => [directive.id, ordinal])),
    },
    metrics: tracks[0].candidate!.metrics,
    diagnostics: [],
    canonicalPathKey: tracks[0].candidate!.canonicalPathKey,
  });
}

async function validatePair(generated: Generated, pair: ArrangementCandidate): Promise<WagCandidateValidationReport> {
  return validateWagCandidate(generated.input, generated.intent, generated.activity, generated.anchor, pair);
}

describe("pair overlap is counted in local primary pulses (WAG §18.3 item 9, §24.3)", () => {
  it("forms and validates the pair when a 6/8 song overlaps only in 4/4 for 5/4 quarters", async () => {
    // Reproducer: before the fix the assembler accepted the pair (the E4 decision lasts one 4/4 pulse) and the
    // validator rejected it with GRAMMAR_BLOCKED / PAIR_PERCEPTIBILITY (5/4 quarters < the 6/8 pulse of 3/2).
    const generated = await generate(SIX_EIGHT_THEN_COMMON);
    const { assembly, validation } = generated;

    expect(reasons(validation)).toEqual([]);
    expect(validation.valid).toBe(true);
    expect(assembly.pairMetrics?.overlapDuration).toEqual(fraction(5, 4));
    expect(assembly.pairMetrics?.threeDistinctPitchDecisionCount).toBe(2);
    expect(candidateShape(assembly)).toEqual(["track:h1+track:h2:complete", "track:h1:complete", "track:h2:complete", "lead-only:partial"]);
    expect(lines(assembly.result.candidates[0])).toEqual({ "track:h1": "r 67 69 r", "track:h2": "r 60 60 r" });
    expect(assembly.defaultCandidateId).toBe(assembly.result.candidates[0].id);
  });

  it("accepts an overlap of exactly one local pulse on both sides (6/8 dotted eighth + 4/4 eighth)", async () => {
    const generated = await generate(EXACTLY_ONE_PULSE);
    const { assembly, validation } = generated;

    expect(reasons(validation)).toEqual([]);
    expect(assembly.pairMetrics?.overlapDuration).toEqual(fraction(5, 4));
    expect(candidateShape(assembly)).toEqual(["track:h1+track:h2:complete", "track:h1:complete", "track:h2:complete", "lead-only:partial"]);
    expect(reasons(await validatePair(generated, assembly.result.candidates[0]))).toEqual([]);
  });

  it("rejects an overlap just under one local pulse on both sides and keeps a valid result with the marginals", async () => {
    const generated = await generate(JUST_UNDER_ONE_PULSE);
    const { assembly, validation } = generated;

    expect(reasons(validation)).toEqual([]);
    expect(assembly.result.status).toBe("complete");
    expect(assembly.pairMetrics).toBeUndefined();
    expect(assembly.rejections).toContainEqual({ scope: "pair", reason: "OPTIONAL_PAIR_LASI_REJECTED", trackPlanIds: ["track:h1", "track:h2"] });
    expect(candidateShape(assembly)).toEqual(["track:h1:complete", "track:h2:complete", "lead-only:partial"]);
    expect(reasons(await validatePair(generated, await pairOfMarginals(generated)))).toEqual(["GRAMMAR_BLOCKED:PAIR_PERCEPTIBILITY"]);
  });

  it("measures a 4/4 song that overlaps only in 6/8 against the 6/8 pulse on both sides", async () => {
    // One quarter of overlap is a full 4/4 pulse but only 2/3 of the 6/8 pulse where it sounds. Before the fix both
    // sides compared it with the first phrase's 4/4 pulse and formed the pair.
    const generated = await generate(COMMON_THEN_SIX_EIGHT);
    const { assembly, validation } = generated;

    expect(reasons(validation)).toEqual([]);
    expect(assembly.result.status).toBe("complete");
    expect(assembly.pairMetrics).toBeUndefined();
    expect(assembly.rejections).toContainEqual({ scope: "pair", reason: "OPTIONAL_PAIR_LASI_REJECTED", trackPlanIds: ["track:h1", "track:h2"] });
    expect(candidateShape(assembly)).toEqual(["track:h2:complete", "track:h1:complete", "lead-only:partial"]);
    expect(reasons(await validatePair(generated, await pairOfMarginals(generated)))).toEqual(["GRAMMAR_BLOCKED:PAIR_PERCEPTIBILITY"]);
  });
});
