import { describe, expect, it } from "vitest";

import { digestAnchorPlan } from "../domain/digest/plans";
import { fraction } from "../domain/fraction";
import type { AnchorLock, PitchLock, VariantStageLocks } from "../domain/locks";
import { createColourCandidateFixtureInput, createWagFixtureInput, materializeSegmentBFixture, pitch } from "./fixtures";
import { deriveAnchorPlanning, planWagActivity, planWagAnchor, planWagIntent, prepareWagLifecycle } from "./lifecycle";
import { solveWagLocally } from "./solver";

const noLocks: VariantStageLocks = { intent: [], activity: [], anchor: [], solver: [] };

async function plans(input: Awaited<ReturnType<typeof createWagFixtureInput>>) {
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw new Error("intent fixture failed");
  const activity = await planWagActivity(input, intent.value);
  if (activity.status !== "complete") throw new Error("activity fixture failed");
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  if (anchor.status !== "complete") throw new Error("anchor fixture failed");
  return { intent: intent.value, activity: activity.value, anchor: anchor.value };
}

describe("WAG v1.1 Anchor and local Solver", () => {
  it("materializes chord-tone anchors and replays them to deterministic independent notes", async () => {
    const input = await createWagFixtureInput({
      fixtureId: "hm-original-major-stepwise-v0",
      generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }],
      maxHarmonyTracks: 1,
      leadNotes: [
        { onset: fraction(0), duration: fraction(1), pitch: pitch("C", 4), lyric: "glo" },
        { onset: fraction(1), duration: fraction(1), pitch: pitch("D", 4), lyric: "ry" },
      ],
    });
    const plan = await plans(input);
    expect(plan.anchor.phraseAnchorPlans[0].nctPlans).toEqual([]);
    expect(plan.anchor.phraseAnchorPlans[0].anchorDirectives.every((directive) => directive.kind === "chord-tone")).toBe(true);

    const solved = await solveWagLocally(input, plan.intent, plan.activity, plan.anchor);
    expect(solved.status).toBe("complete");
    if (solved.status !== "complete") return;
    expect(solved.value.generatedNctPlanCount).toBe(0);
    expect(solved.value.tracks).toHaveLength(1);
    expect(solved.value.tracks[0]).toMatchObject({ selectedByIntent: true, perceptible: true });
    expect(solved.value.tracks[0].decisions.filter((decision) => decision.selectedPitch)).toHaveLength(2);
    expect(solved.value.tracks[0].eventPayloads.every((event) => event.kind === "note" && event.source === "anchor")).toBe(true);
    expect(solved.value.tracks[0].realizedAnchors).toHaveLength(2);
  });

  it("accepts an exact legal PitchLock without retone or rest repair", async () => {
    const base = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const basePlan = await plans(base);
    const baseline = await solveWagLocally(base, basePlan.intent, basePlan.activity, basePlan.anchor);
    if (baseline.status !== "complete") throw new Error("baseline solver failed");
    const first = baseline.value.tracks[0].decisions.find((decision) => decision.selectedPitch);
    if (!first?.selectedPitch) throw new Error("missing baseline decision");
    const lock: PitchLock = {
      id: "lk:simple:pitch:valid:0",
      kind: "pitch",
      presetId: "simple",
      phraseId: first.phraseId,
      trackPlanId: first.trackPlanId,
      position: first.range.start,
      pitch: first.selectedPitch,
    };
    const input = { ...base, locks: { ...noLocks, solver: [lock] } };
    const solved = await solveWagLocally(input, basePlan.intent, basePlan.activity, basePlan.anchor);
    expect(solved.status).toBe("complete");
    if (solved.status === "complete") {
      expect(solved.value.tracks[0].decisions.find((decision) => decision.selectedPitch)?.selectedPitch).toEqual(first.selectedPitch);
    }
  });

  it("blocks an impossible PitchLock at Solver ownership instead of repairing it", async () => {
    const base = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const plan = await plans(base);
    const firstDirective = plan.anchor.phraseAnchorPlans[0].anchorDirectives[0];
    const lock: PitchLock = {
      id: "lk:simple:pitch:invalid:0",
      kind: "pitch",
      presetId: "simple",
      phraseId: plan.anchor.phraseAnchorPlans[0].phraseId,
      trackPlanId: firstDirective.trackPlanId,
      position: firstDirective.position,
      pitch: pitch("C", 8),
    };
    const input = { ...base, locks: { ...noLocks, solver: [lock] } };
    const solved = await solveWagLocally(input, plan.intent, plan.activity, plan.anchor);
    expect(solved.status).toBe("blocked");
    if (solved.status === "blocked") {
      expect(solved.diagnostics).toEqual(expect.arrayContaining([
        expect.objectContaining({
          code: "STAGE_LOCK_SCOPE_INVALID",
          details: expect.objectContaining({ stage: "solver", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }),
        }),
      ]));
    }
  });

  it("keeps N.C. silent through Anchor and Solver", async () => {
    const input = await createWagFixtureInput({ chords: [{ onset: fraction(0), symbol: "N.C." }], maxHarmonyTracks: 1 });
    const plan = await plans(input);
    expect(plan.anchor.phraseAnchorPlans[0].anchorDirectives).toEqual([]);
    const solved = await solveWagLocally(input, plan.intent, plan.activity, plan.anchor);
    expect(solved.status).toBe("complete");
    if (solved.status === "complete") {
      expect(solved.value.tracks[0].eventPayloads.every((event) => event.kind === "rest")).toBe(true);
      expect(solved.value.tracks[0].realizedAnchors).toEqual([]);
    }
  });

  it("rejects a self-consistent Anchor plan with stale frozen authority", async () => {
    const input = await createWagFixtureInput({ generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const plan = await plans(input);
    const prepared = await prepareWagLifecycle(input);
    if (prepared.status !== "complete") throw new Error("fixture preparation failed");
    const staleWithoutDigest = { ...plan.anchor, anchorPlannerVersion: "anchor-planner-tampered" };
    const stale = {
      ...staleWithoutDigest,
      anchorPlanDigest: await digestAnchorPlan(staleWithoutDigest, prepared.value.ordinals),
    };
    const solved = await solveWagLocally(input, plan.intent, plan.activity, stale);
    expect(solved.status).toBe("blocked");
    if (solved.status === "blocked") {
      expect(solved.diagnostics).toEqual([expect.objectContaining({ code: "ALGORITHM_CONFIG_MISMATCH" })]);
    }
  });
});

describe("WAG v1.1 Solver: Anchor re-derivation parity and the tone-restricted octave DP", () => {
  const upperRange = [{ low: pitch("D", 4), high: pitch("C", 6) }];

  it("counts the generated NCT plans and realizes them as planned-nct notes with one RealizedHarmonyAnchor each", async () => {
    const input = await createWagFixtureInput({ generatedRanges: upperRange, maxHarmonyTracks: 1 });
    const plan = await plans(input);
    const solved = await solveWagLocally(input, plan.intent, plan.activity, plan.anchor);
    if (solved.status !== "complete") throw new Error("solver failed");
    expect(solved.value.generatedNctPlanCount).toBe(1);
    const track = solved.value.tracks[0];
    const nct = track.decisions.filter((decision) => decision.candidateKind === "LEAD_PARALLEL_NCT");
    expect(nct).toHaveLength(1);
    expect(nct[0]).toMatchObject({ selectedPitch: pitch("F", 4), nodeCost: 1, originNctPlanId: expect.any(String) });
    expect(nct[0].selectedTone).toBeUndefined();
    const event = track.eventPayloads.find((item) => item.kind === "note" && item.source === "planned-nct");
    expect(event).toMatchObject({ kind: "note", pitch: pitch("F", 4), originDirectiveId: nct[0].originDirectiveId });
    expect(track.realizedAnchors).toHaveLength(track.eventPayloads.filter((item) => item.kind === "note").length);
    expect(track.realizedAnchors.some((anchor) => anchor.directiveId === nct[0].originDirectiveId)).toBe(true);
  });

  it("rejects a forged Anchor tone that is legal but differs from the re-derived plan (ANCHOR_REDERIVATION_MISMATCH)", async () => {
    const input = await createWagFixtureInput({ generatedRanges: upperRange, maxHarmonyTracks: 1 });
    const plan = await plans(input);
    const prepared = await prepareWagLifecycle(input);
    if (prepared.status !== "complete") throw new Error("fixture preparation failed");
    const phrase = plan.anchor.phraseAnchorPlans[0];
    const first = phrase.anchorDirectives[0];
    if (first.kind !== "chord-tone") throw new Error("expected a chord-tone directive");
    const span = input.effectiveChordTimeline.spans[0];
    if (span.parseResult.status !== "ok") throw new Error("fixture chord is not ok");
    const other = span.parseResult.chord.tones.find((tone) => tone.degree !== first.selectedTone.degree)!;
    const forgedWithoutDigest = {
      ...plan.anchor,
      phraseAnchorPlans: [{ ...phrase, anchorDirectives: phrase.anchorDirectives.map((directive) => directive.id === first.id ? { ...first, selectedTone: other } : directive) }],
    };
    const forged = { ...forgedWithoutDigest, anchorPlanDigest: await digestAnchorPlan(forgedWithoutDigest, prepared.value.ordinals) };
    const solved = await solveWagLocally(input, plan.intent, plan.activity, forged);
    expect(solved.status).toBe("blocked");
    if (solved.status === "blocked") {
      expect(solved.diagnostics).toEqual(expect.arrayContaining([expect.objectContaining({
        code: "WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH",
        details: expect.objectContaining({ reason: "ANCHOR_REDERIVATION_MISMATCH" }),
      })]));
    }
  });

  it("lets a PitchLock fix another octave of the Anchor tone, which can move the next decision's octave but never a tone", async () => {
    const lead = [["C", 4], ["C", 4], ["E", 4], ["G", 4]] as const;
    const base = await createWagFixtureInput({
      presetId: "standard", generatedRanges: upperRange, maxHarmonyTracks: 1,
      leadNotes: lead.map(([step, octave], index) => ({ onset: fraction(index), duration: fraction(1), pitch: pitch(step, octave), lyric: "la" })),
    });
    const plan = await plans(base);
    const free = await solveWagLocally(base, plan.intent, plan.activity, plan.anchor);
    if (free.status !== "complete") throw new Error("free solve failed");
    const freeDecisions = free.value.tracks[0].decisions;
    expect(freeDecisions.map((decision) => decision.selectedPitch)).toEqual([pitch("E", 5), pitch("E", 5), pitch("C", 5), pitch("E", 5)]);
    const lock: PitchLock = {
      id: "lk:standard:pitch:octave:0", kind: "pitch", presetId: "standard", phraseId: freeDecisions[0].phraseId,
      trackPlanId: "track:h1", position: freeDecisions[0].range.start, pitch: pitch("E", 4),
    };
    const locked = await solveWagLocally({ ...base, locks: { ...noLocks, solver: [lock] } }, plan.intent, plan.activity, plan.anchor);
    if (locked.status !== "complete") throw new Error("locked solve failed");
    const lockedDecisions = locked.value.tracks[0].decisions;
    expect(lockedDecisions[0].selectedPitch).toEqual(pitch("E", 4));
    expect(lockedDecisions[1].selectedPitch).not.toEqual(freeDecisions[1].selectedPitch);
    expect(lockedDecisions.map((decision) => decision.selectedTone)).toEqual(freeDecisions.map((decision) => decision.selectedTone));
    expect(lockedDecisions.map((decision) => decision.selectedPitch?.step)).toEqual(freeDecisions.map((decision) => decision.selectedPitch?.step));
  });

  it("re-derives exactly the Anchor path when the variant has no PitchLock (no OCTAVE_PATH_DIVERGENCE), including conditioned lower lines and NCT", async () => {
    const inputs = [
      (await materializeSegmentBFixture("hm-v1-1-pair-conditioned-v0")).input,
      (await materializeSegmentBFixture("hm-v1-1-lead-parallel-passing-lower-v0")).input,
      (await materializeSegmentBFixture("hm-v1-1-phrase-final-v0")).input,
      await createColourCandidateFixtureInput("full"),
    ];
    for (const input of inputs) {
      const plan = await plans(input);
      const solved = await solveWagLocally(input, plan.intent, plan.activity, plan.anchor);
      if (solved.status !== "complete") throw new Error(`solver blocked: ${JSON.stringify(solved.diagnostics.map((item) => item.details))}`);
      const prepared = await prepareWagLifecycle(input);
      if (prepared.status !== "complete") throw new Error("fixture preparation failed");
      const derivation = deriveAnchorPlanning(prepared.value, plan.intent, plan.activity);
      expect(derivation.diagnostics).toEqual([]);
      for (const track of solved.value.tracks) {
        const derived = derivation.phrases.flatMap((phrase) => phrase.tracks.filter((entry) => entry.trackPlanId === track.trackPlanId))
          .flatMap((entry) => entry.plan.nodes.filter((node) => node !== undefined).map((node) => node!.candidate.pitch));
        expect(track.decisions.flatMap((decision) => decision.selectedPitch ? [decision.selectedPitch] : [])).toEqual(derived);
      }
    }
  });

  it("includes an AnchorLock position inside a Lead atom in the Solver grid (design D21)", async () => {
    const base = await createWagFixtureInput({
      generatedRanges: upperRange, maxHarmonyTracks: 1,
      leadNotes: [{ onset: fraction(0), duration: fraction(4), pitch: pitch("C", 4), lyric: "la" }],
    });
    const span = base.effectiveChordTimeline.spans[0];
    if (span.parseResult.status !== "ok") throw new Error("fixture chord is not ok");
    const lock: AnchorLock = {
      id: "lk:simple:grid:anchor:0", kind: "anchor-chord-tone", presetId: "simple", phraseId: base.source.phraseRegions[0].id, trackPlanId: "track:h1",
      position: { performanceMeasureIndex: 0, offset: fraction(1) }, chordSpanId: span.id,
      selectedTone: span.parseResult.chord.tones.find((tone) => tone.degree === 5)!,
    };
    const input = { ...base, locks: { ...noLocks, anchor: [lock] } };
    const plan = await plans(input);
    expect(plan.anchor.phraseAnchorPlans[0].anchorDirectives.map((directive) => directive.position.offset)).toEqual([fraction(0), fraction(1)]);
    const solved = await solveWagLocally(input, plan.intent, plan.activity, plan.anchor);
    expect(solved.status).toBe("complete");
    if (solved.status !== "complete") return;
    const decisions = solved.value.tracks[0].decisions;
    expect(decisions.map((decision) => decision.range.start.offset)).toEqual([fraction(0), fraction(1)]);
    expect(decisions[1].selectedTone).toMatchObject({ degree: 5 });
    expect(solved.value.tracks[0].realizedPitchByAnchorLockId[lock.id]).toEqual(decisions[1].selectedPitch);
  });
});
