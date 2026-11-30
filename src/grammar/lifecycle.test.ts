import { describe, expect, it } from "vitest";

import { digestActivityPlan, digestIntentPlan } from "../domain/digest/plans";
import { fraction } from "../domain/fraction";
import type { ActivityLock, PitchLock, VariantStageLocks } from "../domain/locks";
import { COMMON_TIME, COMPOUND_DUPLE, timeSignature } from "../domain/meter";
import { musicalRange } from "../domain/time";
import {
  REQUIRED_SEGMENT_B_FIXTURE_IDS,
  SEGMENT_B_FIXTURE_EXPECTATIONS,
  createWagFixtureInput,
  materializeSegmentBFixture,
  pitch,
} from "./fixtures";
import {
  planWagActivity,
  planWagAnchor,
  planWagIntent,
  prepareWagLifecycle,
  primaryPulseAt,
} from "./lifecycle";
import { buildRegressionInput } from "./regression/build-input";
import { REGRESSION_CONFIGS, type RegressionSong } from "./regression/songs";
import { executeWagSegmentB } from "./segment-b";
import { solveWagLocally } from "./solver";

const noLocks: VariantStageLocks = { intent: [], activity: [], anchor: [], solver: [] };

describe("Segment B fixture materialization", () => {
  it("declares every required fixture with a stable ID and explicit expectation", () => {
    expect(new Set(REQUIRED_SEGMENT_B_FIXTURE_IDS).size).toBe(REQUIRED_SEGMENT_B_FIXTURE_IDS.length);
    for (const fixtureId of REQUIRED_SEGMENT_B_FIXTURE_IDS) {
      expect(SEGMENT_B_FIXTURE_EXPECTATIONS[fixtureId]).toEqual(expect.objectContaining({
        fixtureId,
        expectedStatus: expect.stringMatching(/^(complete|partial|blocked)$/),
        expectedOutcome: expect.any(String),
      }));
      expect(SEGMENT_B_FIXTURE_EXPECTATIONS[fixtureId].expectedOutcome.length).toBeGreaterThan(0);
    }
  });

  it.each(REQUIRED_SEGMENT_B_FIXTURE_IDS)("materializes canonical input for %s", async (fixtureId) => {
    const fixture = await materializeSegmentBFixture(fixtureId);
    expect(fixture.input.source.title).toBe(fixtureId);
    expect(fixture.input.source.revisionDigest).toHaveLength(64);
    expect(fixture.input.effectiveChordTimeline.digest).toHaveLength(64);
    expect(fixture.input.sourceLeadAtomization.digest).toHaveLength(64);
    expect(fixture.expected.fixtureId).toBe(fixtureId);
  });
});

describe("WAG v1.1 Intent lifecycle", () => {
  it("blocks stale Source/config semantics and invalid stage-lock scope before planning", async () => {
    const base = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const staleSource = {
      ...base,
      source: {
        ...base.source,
        sourceMeasures: base.source.sourceMeasures.map((measure, measureIndex) => measureIndex === 0 ? {
          ...measure,
          leadEvents: measure.leadEvents.map((event, eventIndex) => eventIndex === 0 && event.kind === "note"
            ? { ...event, pitch: pitch("D", 4) }
            : event),
        } : measure),
      },
    };
    const staleConfig = { ...base, effectiveConfig: { ...base.effectiveConfig, maxHarmonyTracks: 0 as const } };
    const outsideLock: PitchLock = {
      id: "lk:simple:outside:0",
      kind: "pitch",
      presetId: "simple",
      phraseId: base.source.phraseRegions[0].id,
      trackPlanId: "track:h1",
      position: { performanceMeasureIndex: 1, offset: fraction(0) },
      pitch: pitch("E", 4),
    };
    const invalidLock = { ...base, locks: { ...noLocks, solver: [outsideLock] } };
    const [sourceResult, configResult, lockResult] = await Promise.all([
      planWagIntent(staleSource),
      planWagIntent(staleConfig),
      planWagIntent(invalidLock),
    ]);
    expect(sourceResult.status).toBe("blocked");
    expect(configResult.status).toBe("blocked");
    expect(lockResult.status).toBe("blocked");
    if (sourceResult.status === "blocked") expect(sourceResult.diagnostics.map((diagnostic) => diagnostic.code)).toContain("SOURCE_REVISION_MISMATCH");
    if (configResult.status === "blocked") expect(configResult.diagnostics.map((diagnostic) => diagnostic.code)).toContain("ALGORITHM_CONFIG_MISMATCH");
    if (lockResult.status === "blocked") expect(lockResult.diagnostics.map((diagnostic) => diagnostic.code)).toContain("STAGE_LOCK_SCOPE_INVALID");
  });

  it("persists the sole one-singer Upper role selected by the frozen preview", async () => {
    const input = await createWagFixtureInput({
      fixtureId: "hm-segment-b-one-singer-upper-wins-v0",
      generatedRanges: [{ low: pitch("E", 4), high: pitch("G", 4) }],
      maxHarmonyTracks: 1,
      leadNotes: [{ onset: fraction(0), duration: fraction(4), pitch: pitch("C", 4), lyric: "la" }],
    });
    const result = await planWagIntent(input);
    expect(result.status).toBe("complete");
    if (result.status !== "complete") return;
    const phrase = result.value.phraseIntents[0];
    expect(phrase.harmonyExpectation).toBe("H1-required");
    expect(phrase.trackRoles).toEqual([expect.objectContaining({ placementRole: "upper", trackPlanId: "track:h1" })]);
    expect(result.value.sectionIntents[0].intensityTarget.registerSpreadRange).toEqual([4, 7]);
    expect(phrase.cadencePolicy).toBe("open");
  });

  it("persists Lower when the same singer is structurally Lower-only", async () => {
    const input = await createWagFixtureInput({
      fixtureId: "hm-segment-b-one-singer-lower-wins-v0",
      generatedRanges: [{ low: pitch("E", 3), high: pitch("B", 3) }],
      maxHarmonyTracks: 1,
    });
    const result = await planWagIntent(input);
    expect(result.status).toBe("complete");
    if (result.status !== "complete") return;
    expect(result.value.phraseIntents[0].trackRoles).toEqual([
      expect.objectContaining({ placementRole: "lower", trackPlanId: "track:h1" }),
    ]);
  });

  it("evaluates the two exact Upper/Lower bijections and persists one role per track", async () => {
    const input = await createWagFixtureInput({
      fixtureId: "hm-segment-b-two-singer-bijections-v0",
      presetId: "standard",
      maxHarmonyTracks: 2,
      generatedRanges: [
        { low: pitch("D", 4), high: pitch("C", 6) },
        { low: pitch("C", 2), high: pitch("B", 3) },
      ],
    });
    const result = await planWagIntent(input);
    expect(result.status).toBe("complete");
    if (result.status !== "complete") return;
    expect(result.value.phraseIntents[0].trackRoles).toEqual([
      expect.objectContaining({ trackPlanId: "track:h1", placementRole: "upper" }),
      expect.objectContaining({ trackPlanId: "track:h2", placementRole: "lower" }),
    ]);
    expect(result.value.grammarTrace?.candidatesByPhraseId[result.value.phraseIntents[0].phraseId]).toHaveLength(2);
  });

  it("derives exact open/closed cadence metadata without changing local selection", async () => {
    const openInput = await createWagFixtureInput({ sectionType: "chorus", sectionVariant: "base" });
    const closedInput = await createWagFixtureInput({ sectionType: "ending", sectionVariant: "final" });
    const [open, closed] = await Promise.all([planWagIntent(openInput), planWagIntent(closedInput)]);
    expect(open.status).toBe("complete");
    expect(closed.status).toBe("complete");
    if (open.status === "complete" && closed.status === "complete") {
      expect(open.value.phraseIntents[0].cadencePolicy).toBe("open");
      expect(closed.value.phraseIntents[0].cadencePolicy).toBe("closed");
    }
  });

  it("is invariant to input array order and display-only renames", async () => {
    const input = await createWagFixtureInput({ presetId: "standard", maxHarmonyTracks: 2 });
    const renamed = {
      ...input,
      performers: [...input.performers].reverse().map((performer, index) => ({ ...performer, displayName: `Renamed ${index}` })),
      trackPlans: [...input.trackPlans].reverse().map((track) => ({ ...track, displayLabel: `Track ${track.canonicalOrdinal}` })),
      assignments: [...input.assignments].reverse(),
    };
    const [left, right] = await Promise.all([planWagIntent(input), planWagIntent(renamed)]);
    expect(left.status).toBe("complete");
    expect(right.status).toBe("complete");
    if (left.status === "complete" && right.status === "complete") {
      expect(right.value.intentInputDigest).toBe(left.value.intentInputDigest);
      expect(right.value.intentPlanDigest).toBe(left.value.intentPlanDigest);
      expect(right.value.phraseIntents.map((phrase) => phrase.trackRoles)).toEqual(
        left.value.phraseIntents.map((phrase) => phrase.trackRoles),
      );
    }
  });

  it("uses [0,0] spread and Lead-only complete intent when harmony is not expected", async () => {
    const input = await createWagFixtureInput({ maxHarmonyTracks: 0 });
    const result = await planWagIntent(input);
    expect(result.status).toBe("complete");
    if (result.status !== "complete") return;
    expect(result.value.phraseIntents[0]).toMatchObject({ harmonyExpectation: "none", textureId: "UNISON", trackRoles: [] });
    expect(result.value.sectionIntents[0].intensityTarget.registerSpreadRange).toEqual([0, 0]);
  });
});

describe("WAG v1.1 Activity lifecycle", () => {
  it("owns only rest versus independent-note and retains no pitch or tone", async () => {
    const input = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const intent = await planWagIntent(input);
    expect(intent.status).toBe("complete");
    if (intent.status !== "complete") return;
    const activity = await planWagActivity(input, intent.value);
    expect(activity.status).toBe("complete");
    if (activity.status !== "complete") return;
    expect(activity.value.phraseActivityPlans[0].activitySpans.every((span) => span.activity.state === "independent-note")).toBe(true);
    const serialized = JSON.stringify(activity.value);
    expect(serialized).not.toContain('"pitch"');
    expect(serialized).not.toContain("selectedTone");
  });

  it("emits durable R7 hard-impossibility evidence even without selector trace", async () => {
    const input = await createWagFixtureInput({
      generatedRanges: [{ low: pitch("C", 4), high: pitch("C", 4) }],
      maxHarmonyTracks: 1,
    });
    const intent = await planWagIntent(input);
    expect(intent.status).toBe("complete");
    if (intent.status !== "complete") return;
    const activity = await planWagActivity(input, intent.value);
    expect(activity.status).toBe("complete");
    if (activity.status !== "complete") return;
    const evidence = activity.value.phraseActivityPlans[0].decisionEvidence;
    expect(evidence.length).toBeGreaterThan(0);
    expect(evidence[0]).toEqual(expect.objectContaining({
      trackPlanId: "track:h1",
      reason: "LOCAL_REST_HARD_IMPOSSIBILITY",
      hardLegalCandidateCount: 0,
      sourceToneSpellingExclusionCount: expect.any(Number),
    }));
    expect(activity.value.phraseActivityPlans[0].activitySpans.some((span) => span.activity.state === "rest")).toBe(true);
  });

  it("keeps durable rest evidence outside the Activity musical digest", async () => {
    const input = await createWagFixtureInput({ generatedRanges: [{ low: pitch("C", 4), high: pitch("C", 4) }], maxHarmonyTracks: 1 });
    const prepared = await prepareWagLifecycle(input);
    const intent = await planWagIntent(input);
    if (prepared.status !== "complete" || intent.status !== "complete") throw new Error("fixture preparation failed");
    const activity = await planWagActivity(input, intent.value);
    if (activity.status !== "complete") throw new Error("activity failed");
    const altered = {
      ...activity.value,
      phraseActivityPlans: activity.value.phraseActivityPlans.map((phrase) => ({
        ...phrase,
        decisionEvidence: phrase.decisionEvidence.map((evidence) => ({ ...evidence, sourceToneSpellingExclusionCount: 999 })),
      })),
    };
    expect(await digestActivityPlan(altered, prepared.value.ordinals)).toBe(activity.value.activityPlanDigest);
  });

  it("makes explicit N.C. baseline-ineligible and rest without false impossibility evidence", async () => {
    const fixture = await materializeSegmentBFixture("hm-segment-b-all-nc-v0");
    const intent = await planWagIntent(fixture.input);
    expect(intent.status).toBe("complete");
    if (intent.status !== "complete") return;
    const activity = await planWagActivity(fixture.input, intent.value);
    expect(activity.status).toBe("complete");
    if (activity.status !== "complete") return;
    expect(intent.value.phraseIntents[0].harmonyExpectation).toBe("none");
    expect(activity.value.phraseActivityPlans[0].activitySpans.every((span) => span.activity.state === "rest")).toBe(true);
    expect(activity.value.phraseActivityPlans[0].decisionEvidence).toEqual([]);
  });

  it("blocks an ActivityLock that requires impossible sounding", async () => {
    const base = await createWagFixtureInput({ generatedRanges: [{ low: pitch("C", 4), high: pitch("C", 4) }], maxHarmonyTracks: 1 });
    const phraseId = base.source.phraseRegions[0].id;
    const firstRange = base.sourceLeadAtomization.atoms[0].range;
    const lock: ActivityLock = {
      id: "lk:simple:activity:impossible:0",
      kind: "activity",
      presetId: base.effectiveConfig.presetId,
      phraseId,
      trackPlanId: "track:h1",
      range: firstRange,
      activity: { state: "independent-note", behavior: "independent-harmony" },
    };
    const input = { ...base, locks: { ...noLocks, activity: [lock] } };
    const intent = await planWagIntent(input);
    expect(intent.status).toBe("complete");
    if (intent.status !== "complete") return;
    const activity = await planWagActivity(input, intent.value);
    expect(activity.status).toBe("blocked");
    if (activity.status === "blocked") {
      expect(activity.diagnostics).toEqual([expect.objectContaining({
        code: "STAGE_LOCK_SCOPE_INVALID",
        details: expect.objectContaining({ reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }),
      })]);
    }
  });

  it("uses exact 4/4 and 6/8 primary pulses", async () => {
    const common = await createWagFixtureInput({ meter: COMMON_TIME });
    const compound = await createWagFixtureInput({
      meter: COMPOUND_DUPLE,
      leadNotes: [{ onset: fraction(0), duration: fraction(3, 2), pitch: pitch("C", 4), lyric: "la" }],
    });
    const [commonPrepared, compoundPrepared] = await Promise.all([prepareWagLifecycle(common), prepareWagLifecycle(compound)]);
    if (commonPrepared.status !== "complete" || compoundPrepared.status !== "complete") throw new Error("fixture preparation failed");
    expect(primaryPulseAt(commonPrepared.value, { performanceMeasureIndex: 0, offset: fraction(0) })).toEqual(fraction(1));
    expect(primaryPulseAt(compoundPrepared.value, { performanceMeasureIndex: 0, offset: fraction(0) })).toEqual(fraction(3, 2));
    const compoundIntent = await planWagIntent(compound);
    expect(compoundIntent.status).toBe("complete");
    if (compoundIntent.status === "complete") expect(compoundIntent.value.phraseIntents[0].harmonyExpectation).toBe("H1-required");
  });

  it("plans explicit 2/4 bars with quarter pulses and retains their two-beat duration", async () => {
    const input = await createWagFixtureInput({ meter: timeSignature(2, 4, [1, 1]), leadNotes: [
      { onset: fraction(0), duration: fraction(1), pitch: pitch("C", 4) },
      { onset: fraction(1), duration: fraction(1), pitch: pitch("D", 4) },
    ] });
    expect(input.source.sourceMeasures[0].duration).toEqual(fraction(2));
    const prepared = await prepareWagLifecycle(input);
    expect(prepared.status).toBe("complete");
    if (prepared.status !== "complete") throw new Error("duple preparation failed");
    expect(primaryPulseAt(prepared.value, { performanceMeasureIndex: 0, offset: fraction(1) })).toEqual(fraction(1));
    const intent = await planWagIntent(input);
    if (intent.status !== "complete") throw new Error("duple intent failed");
    const activity = await planWagActivity(input, intent.value);
    expect(activity.status).toBe("complete");
    if (activity.status !== "complete") throw new Error("duple activity failed");
    expect((await planWagAnchor(input, intent.value, activity.value)).status).toBe("complete");
  });

  it("splits Activity at an exact lock boundary without creating persistent source atoms", async () => {
    const base = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const phraseId = base.source.phraseRegions[0].id;
    const lockRange = musicalRange(
      { performanceMeasureIndex: 0, offset: fraction(1, 2) },
      { performanceMeasureIndex: 0, offset: fraction(1) },
    );
    const lock: ActivityLock = { id: "lk:simple:activity:rest:0", kind: "activity", presetId: "simple", phraseId, trackPlanId: "track:h1", range: lockRange, activity: { state: "rest" } };
    const input = { ...base, locks: { ...noLocks, activity: [lock] } };
    const intent = await planWagIntent(input);
    if (intent.status !== "complete") throw new Error("intent failed");
    const activity = await planWagActivity(input, intent.value);
    expect(activity.status).toBe("complete");
    if (activity.status === "complete") {
      expect(activity.value.phraseActivityPlans[0].activitySpans).toEqual(expect.arrayContaining([
        expect.objectContaining({ range: lockRange, activity: { state: "rest" } }),
      ]));
      expect(base.sourceLeadAtomization.atoms.some((atom) => atom.range.start.offset.n === 1 && atom.range.start.offset.d === 2)).toBe(false);
    }
  });

  it("rejects self-consistent plans whose frozen upstream authority was changed", async () => {
    const input = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const prepared = await prepareWagLifecycle(input);
    const intent = await planWagIntent(input);
    if (prepared.status !== "complete" || intent.status !== "complete") throw new Error("intent fixture failed");
    const staleIntentWithoutDigest = { ...intent.value, plannerVersion: "planner-tampered" };
    const staleIntent = {
      ...staleIntentWithoutDigest,
      intentPlanDigest: await digestIntentPlan(staleIntentWithoutDigest, prepared.value.ordinals),
    };
    const rejectedActivity = await planWagActivity(input, staleIntent);
    expect(rejectedActivity.status).toBe("blocked");
    if (rejectedActivity.status === "blocked") {
      expect(rejectedActivity.diagnostics).toEqual([expect.objectContaining({ code: "ALGORITHM_CONFIG_MISMATCH" })]);
    }

    const activity = await planWagActivity(input, intent.value);
    if (activity.status !== "complete") throw new Error("activity fixture failed");
    const staleActivityWithoutDigest = { ...activity.value, activityPlannerVersion: "activity-planner-tampered" };
    const staleActivity = {
      ...staleActivityWithoutDigest,
      activityPlanDigest: await digestActivityPlan(staleActivityWithoutDigest, prepared.value.ordinals),
    };
    const rejectedAnchor = await planWagAnchor(input, intent.value, staleActivity);
    expect(rejectedAnchor.status).toBe("blocked");
    if (rejectedAnchor.status === "blocked") {
      expect(rejectedAnchor.diagnostics).toEqual([expect.objectContaining({ code: "ALGORITHM_CONFIG_MISMATCH" })]);
    }
  });
});

describe("WAG v1.1 phrase planning in the lifecycle stages", () => {
  const upperRange = { low: pitch("D", 4), high: pitch("C", 6) };
  const lowerRange = { low: pitch("C", 2), high: pitch("B", 3) };

  async function runStages(input: Awaited<ReturnType<typeof createWagFixtureInput>>) {
    const intent = await planWagIntent(input);
    if (intent.status !== "complete") throw new Error("intent failed");
    const activity = await planWagActivity(input, intent.value);
    if (activity.status !== "complete") throw new Error("activity failed");
    const anchor = await planWagAnchor(input, intent.value, activity.value);
    if (anchor.status !== "complete") throw new Error("anchor failed");
    return { intent: intent.value, activity: activity.value, anchor: anchor.value };
  }

  it("scores the role preview with the standalone plan cost of every track (design §3.1, D19)", async () => {
    const input = await createWagFixtureInput({ presetId: "standard", maxHarmonyTracks: 2, generatedRanges: [upperRange, lowerRange] });
    const intent = await planWagIntent(input);
    if (intent.status !== "complete") throw new Error("intent failed");
    const trace = intent.value.grammarTrace?.candidatesByPhraseId[intent.value.phraseIntents[0].phraseId] ?? [];
    expect(trace).toHaveLength(2);
    // Upper E4 F4* G4 C5 (cost 29) and Lower E3 F3* G3 E3 (cost 12), both planned without conditioning.
    expect(trace.find((entry) => entry.eligible)?.score).toBe(41);
    expect(trace.every((entry) => Number.isSafeInteger(entry.score) && entry.score >= 0)).toBe(true);
  });

  it("emits chord-tone and planned-nct directives with the NonChordTonePlan of design §2.11 example 1", async () => {
    const { input } = await materializeSegmentBFixture("hm-original-lead-nct-passing-v0");
    const { anchor } = await runStages(input);
    const phrase = anchor.phraseAnchorPlans[0];
    expect(phrase.anchorDirectives.map((directive) => directive.kind)).toEqual(["chord-tone", "planned-nct", "chord-tone"]);
    expect(phrase.anchorDirectives[0]).toMatchObject({ kind: "chord-tone", selectedTone: { degree: 3, alteration: 0, role: "third", origin: "quality" } });
    expect(phrase.anchorDirectives[2]).toMatchObject({ kind: "chord-tone", selectedTone: { degree: 5 } });
    expect(phrase.nctPlans).toEqual([{
      id: "nct:simple:0:1:0:1/1:passing",
      trackPlanId: "track:h1",
      position: { performanceMeasureIndex: 0, offset: fraction(1) },
      contextChordSpanId: input.effectiveChordTimeline.spans[0].id,
      targetChordSpanId: input.effectiveChordTimeline.spans[0].id,
      resolutionDirectiveId: phrase.anchorDirectives[2].id,
      resolutionDeadline: { performanceMeasureIndex: 0, offset: fraction(2) },
      kind: "passing",
      preparationDirectiveId: phrase.anchorDirectives[0].id,
      direction: "up",
      vocabulary: "lead-parallel",
      pitchClass: { step: "F", alter: 0 },
      leadIntervalClass: 3,
    }]);
    expect(phrase.anchorDirectives[1]).toEqual({
      kind: "planned-nct", id: expect.any(String), trackPlanId: "track:h1", position: { performanceMeasureIndex: 0, offset: fraction(1) },
      contextChordSpanId: input.effectiveChordTimeline.spans[0].id, nctPlanId: "nct:simple:0:1:0:1/1:passing",
    });
  });

  it("orders directive ordinals by track ordinal even when the Upper-role track is track 2 and is planned first", async () => {
    const input = await createWagFixtureInput({ presetId: "standard", maxHarmonyTracks: 2, generatedRanges: [lowerRange, upperRange] });
    const { intent, anchor } = await runStages(input);
    expect(intent.phraseIntents[0].trackRoles).toEqual([
      expect.objectContaining({ trackPlanId: "track:h1", placementRole: "lower" }),
      expect.objectContaining({ trackPlanId: "track:h2", placementRole: "upper" }),
    ]);
    const directives = anchor.phraseAnchorPlans[0].anchorDirectives;
    expect(directives.map((directive) => directive.trackPlanId)).toEqual(["track:h1", "track:h1", "track:h1", "track:h1", "track:h2", "track:h2", "track:h2", "track:h2"]);
    expect(directives.map((directive) => Number(directive.id.split(":").at(-1)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const solved = await solveWagLocally(input, intent, (await runStages(input)).activity, anchor);
    expect(solved.status).toBe("complete");
    if (solved.status !== "complete") return;
    const names = (index: number) => solved.value.tracks[index].decisions.map((decision) =>
      decision.selectedPitch ? `${decision.selectedPitch.step}${decision.selectedPitch.octave}${decision.candidateKind === "CHORD_TONE" ? "" : "*"}` : "-").join(" ");
    // The lower track (conditioned on the upper track) and the upper track are the same lines as when the tracks are swapped.
    expect(names(0)).toBe("G3 G3 G3 E3");
    expect(names(1)).toBe("E4 F4* G4 C5");
  });

  it("splits Activity and Anchor at a lock boundary without rest-repairing the lattice", async () => {
    const base = await createWagFixtureInput({ presetId: "simple", maxHarmonyTracks: 1, generatedRanges: [upperRange] });
    const restRange = musicalRange(
      { performanceMeasureIndex: 0, offset: fraction(1) },
      { performanceMeasureIndex: 0, offset: fraction(2) },
    );
    const lock: ActivityLock = { id: "lk:simple:activity:rest:run", kind: "activity", presetId: "simple", phraseId: base.source.phraseRegions[0].id, trackPlanId: "track:h1", range: restRange, activity: { state: "rest" } };
    const { anchor, activity } = await runStages({ ...base, locks: { ...noLocks, activity: [lock] } });
    // The rest splits the run: the NCT candidate at beat 2 disappears and the planner never sounds across the rest.
    expect(anchor.phraseAnchorPlans[0].nctPlans).toEqual([]);
    expect(anchor.phraseAnchorPlans[0].anchorDirectives).toHaveLength(3);
    expect(activity.phraseActivityPlans[0].activitySpans.map((span) => span.activity.state)).toEqual(["independent-note", "rest", "independent-note"]);
  });
});

describe("WAG v1.1 phrase-entry continuity (design §2.6.4, D6)", () => {
  const sopranoOnly = REGRESSION_CONFIGS[2];

  async function secondPhraseFirstPitch(measures: readonly string[]): Promise<string> {
    const song: RegressionSong = { name: "entry", key: { step: "C", alter: 0, mode: "major" }, measures, chords: ["C", "C"], phrases: [[0, 1], [1, 2]] };
    const input = await buildRegressionInput(song, sopranoOnly, "standard");
    const run = await executeWagSegmentB(input);
    if (run.status === "blocked") throw new Error(`blocked at ${run.stage}`);
    const decision = run.generation.marginals[0].track.decisions.filter((entry) => entry.selectedPitch).at(-1)?.selectedPitch;
    if (!decision) throw new Error("no sounding decision");
    return `${decision.step}${decision.octave}`;
  }

  it("lets a sounding adjacent last decision of the previous phrase pull the next phrase's first pitch toward it", async () => {
    // Phrase 1 holds the Lead on G4, so the upper line sits on E5 (a major sixth). Over the Lead C4 the standalone best is E4
    // (cost 0), but the 12-semitone phrase-entry leap costs more than the E5 compound-distance cost, so phrase 2 starts on E5.
    expect(await secondPhraseFirstPitch(["G4 G4 G4 G4", "C4:4"])).toBe("E5");
  });

  it("applies no entry cost when the previous phrase did not sound at its end", async () => {
    expect(await secondPhraseFirstPitch(["r:4", "C4:4"])).toBe("E4");
  });
});
