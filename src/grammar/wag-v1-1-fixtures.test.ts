import { describe, expect, it } from "vitest";

import type { SpelledPitch } from "../domain/pitch";
import {
  createColourCandidateFixtureInput,
  materializeSegmentBFixture,
  type SegmentBFixtureId,
} from "./fixtures";
import { planWagActivity, planWagAnchor, planWagIntent, type WagLifecycleInput } from "./lifecycle";
import { executeWagSegmentB, type WagSegmentBExecution } from "./segment-b";

/** Executable expectations of the WAG v1.1 Segment B fixtures (design §10.2 and Appendix 2.11 worked examples). */

const name = (pitch: SpelledPitch): string =>
  `${pitch.step}${pitch.alter === 1 ? "#" : pitch.alter === -1 ? "b" : ""}${pitch.octave}`;

type Completed = Exclude<WagSegmentBExecution, { readonly status: "blocked" }>;

async function execute(fixtureId: SegmentBFixtureId): Promise<{ readonly input: WagLifecycleInput; readonly result: WagSegmentBExecution }> {
  const { input } = await materializeSegmentBFixture(fixtureId);
  return { input, result: await executeWagSegmentB(input) };
}

function completed(result: WagSegmentBExecution): Completed {
  if (result.status === "blocked") throw new Error(`expected a generation, got ${result.stage}: ${result.diagnostics.map((item) => item.code).join(",")}`);
  return result;
}

/** `E4 F4* G4`: the sounding pitches of the marginal of `trackPlanId`; a trailing `*` marks a generated NCT. */
function line(result: Completed, trackPlanId: string): string {
  const marginal = result.generation.marginals.find((entry) => entry.track.trackPlanId === trackPlanId);
  if (!marginal) throw new Error(`no marginal for ${trackPlanId}`);
  return marginal.track.decisions
    .map((decision) => decision.selectedPitch ? `${name(decision.selectedPitch)}${decision.candidateKind === "CHORD_TONE" ? "" : "*"}` : "-")
    .join(" ");
}

async function stagePlans(input: WagLifecycleInput) {
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw new Error("intent failed");
  const activity = await planWagActivity(input, intent.value);
  if (activity.status === "blocked") return { intent: intent.value, activity };
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  return { intent: intent.value, activity, anchor };
}

describe("WAG v1.1 Segment B fixtures", () => {
  it("hm-v1-1-greedy-dead-end-resolved-v0: reachability finds G4 C5 G4 where v1.0.1 rested", async () => {
    const { input, result } = await execute("hm-v1-1-greedy-dead-end-resolved-v0");
    const run = completed(result);
    expect(run.status).toBe("complete");
    expect(line(run, "track:h1")).toBe("G4 C5 G4");
    const plans = await stagePlans(input);
    if (plans.activity.status !== "complete") throw new Error("activity failed");
    expect(plans.activity.value.phraseActivityPlans[0].decisionEvidence).toEqual([]);
    expect(plans.activity.value.phraseActivityPlans[0].activitySpans.every((span) => span.activity.state === "independent-note")).toBe(true);
  });

  it("hm-original-activity-hard-leap-dead-end-v0: a genuine dead end rests with hard-impossibility evidence and re-enters", async () => {
    const { input, result } = await execute("hm-original-activity-hard-leap-dead-end-v0");
    const run = completed(result);
    expect(run.status).toBe("partial");
    expect(line(run, "track:h1")).toBe("E4 - E4");
    const plans = await stagePlans(input);
    if (plans.activity.status !== "complete") throw new Error("activity failed");
    expect(plans.activity.value.phraseActivityPlans[0].decisionEvidence).toEqual([
      expect.objectContaining({ reason: "LOCAL_REST_HARD_IMPOSSIBILITY", continuityState: "continuous", hardLegalCandidateCount: 0 }),
    ]);
    expect(plans.activity.value.phraseActivityPlans[0].attackEvents.map((event) => event.kind)).toEqual(["attack", "release", "reentry", "release"]);
  });

  it("hm-v1-1-lead-parallel-passing-lower-v0: the lower voice shadows the lead NCT with a parallel sixth", async () => {
    const { input, result } = await execute("hm-v1-1-lead-parallel-passing-lower-v0");
    const run = completed(result);
    expect(line(run, "track:h1")).toBe("E3 F3* G3 E3");
    const plans = await stagePlans(input);
    if (plans.anchor?.status !== "complete") throw new Error("anchor failed");
    const nctPlans = plans.anchor.value.phraseAnchorPlans[0].nctPlans;
    expect(nctPlans).toEqual([expect.objectContaining({
      kind: "passing", direction: "up", vocabulary: "lead-parallel", pitchClass: { step: "F", alter: 0 }, leadIntervalClass: 6,
    })]);
    const marginal = run.generation.marginals[0].candidate!;
    expect(marginal.metrics.plannedNctResolution).toMatchObject({ numerator: 1, denominator: 1 });
    expect(Object.values(marginal.generatedEventsByTrack).flat().filter((event) => event.kind === "note" && event.source === "planned-nct")).toHaveLength(1);
  });

  it("hm-v1-1-colour-candidate-v0: colour-parallel candidates exist in the full preset only and are not chosen here", async () => {
    const full = completed(await executeWagSegmentB(await createColourCandidateFixtureInput("full")));
    const standard = completed(await executeWagSegmentB(await createColourCandidateFixtureInput("standard")));
    expect(line(full, "track:h1")).toBe("C5 E5 F5* E5");
    expect(line(standard, "track:h1")).toBe("C5 E5 F5* E5");
    // d1 is G4, half a beat long on a weak onset over a chord-tone Lead: the full preset adds exactly the colour B4.
    const count = (run: Completed) => run.generation.marginals[0].track.decisions[1].exhaustiveCandidateCount;
    expect(count(full)).toBe(count(standard) + 1);
    expect(full.generation.marginals[0].track.decisions[1].candidateKind).toBe("CHORD_TONE");
    const fixture = completed((await execute("hm-v1-1-colour-candidate-v0")).result);
    expect(fixture.generation.result.presetId).toBe("full");
  });

  it("hm-v1-1-phrase-final-v0: the phrase ends on the third of the final chord", async () => {
    const run = completed((await execute("hm-v1-1-phrase-final-v0")).result);
    expect(line(run, "track:h1")).toBe("C5 A4 G4 E4");
    expect(run.generation.marginals[0].metrics.phraseFinalCount).toBe(1);
    expect(run.generation.marginals[0].metrics.phraseFinalThirdSixthCount).toBe(1);
  });

  it("hm-v1-1-pair-conditioned-v0: the lower line is conditioned on the upper line and is the same line in the pair", async () => {
    const run = completed((await execute("hm-v1-1-pair-conditioned-v0")).result);
    expect(line(run, "track:h1")).toBe("E4 F4* G4 C5");
    expect(line(run, "track:h2")).toBe("G3 G3 G3 E3");
    const pair = run.generation.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 2)!;
    expect(pair).toBeDefined();
    for (const marginal of run.generation.marginals) {
      const trackPlanId = marginal.track.trackPlanId;
      expect(JSON.stringify(pair.generatedEventsByTrack[trackPlanId].map((event) => event.kind === "note" ? [event.range, event.pitch, event.source] : [event.range])))
        .toBe(JSON.stringify(marginal.candidate!.generatedEventsByTrack[trackPlanId].map((event) => event.kind === "note" ? [event.range, event.pitch, event.source] : [event.range])));
    }
    expect(run.generation.pairMetrics).toMatchObject({ jointMoveCount: 1, parallelPerfectCount: 0, dropoutParity: true });
    expect(run.generation.pairMetrics!.fewerThanThreePitchClassDuration).toEqual({ n: 1, d: 1 });
  });

  it("hm-v1-1-nct-anchor-lock-v0: an anchor-chord-tone lock keeps the decision a chord tone and removes the NCT", async () => {
    const { input, result } = await execute("hm-v1-1-nct-anchor-lock-v0");
    const run = completed(result);
    expect(run.status).toBe("complete");
    expect(line(run, "track:h1")).toBe("E4 G4 G4");
    const plans = await stagePlans(input);
    if (plans.anchor?.status !== "complete") throw new Error("anchor failed");
    expect(plans.anchor.value.phraseAnchorPlans[0].nctPlans).toEqual([]);
    expect(plans.anchor.value.phraseAnchorPlans[0].anchorDirectives.every((directive) => directive.kind === "chord-tone")).toBe(true);
  });

  it("hm-v1-1-nct-pitch-lock-valid-v0: a PitchLock on the planned NCT pitch is honoured", async () => {
    const run = completed((await execute("hm-v1-1-nct-pitch-lock-valid-v0")).result);
    expect(run.status).toBe("complete");
    expect(line(run, "track:h1")).toBe("E4 F4* G4");
  });

  it("hm-v1-1-nct-pitch-lock-invalid-v0: a PitchLock off the planned NCT pitch blocks at the Solver", async () => {
    const run = (await execute("hm-v1-1-nct-pitch-lock-invalid-v0")).result;
    expect(run.status).toBe("blocked");
    if (run.status !== "blocked") return;
    expect(run.stage).toBe("solver");
    expect(run.diagnostics).toEqual([expect.objectContaining({
      code: "STAGE_LOCK_SCOPE_INVALID",
      details: expect.objectContaining({ stage: "solver", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }),
    })]);
  });

  it("hm-v1-1-reachability-activity-lock-v0: an independent-note ActivityLock on an unreachable decision blocks at Activity", async () => {
    const run = (await execute("hm-v1-1-reachability-activity-lock-v0")).result;
    expect(run.status).toBe("blocked");
    if (run.status !== "blocked") return;
    expect(run.stage).toBe("activity");
    expect(run.diagnostics).toEqual([expect.objectContaining({
      code: "STAGE_LOCK_SCOPE_INVALID",
      details: expect.objectContaining({ stage: "activity", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }),
    })]);
  });

  it("is deterministic across 101 executions of the generated-NCT fixture", async () => {
    const { input } = await materializeSegmentBFixture("hm-v1-1-lead-parallel-passing-lower-v0");
    const baseline = JSON.stringify(await executeWagSegmentB(input));
    expect(baseline).toContain('"source":"planned-nct"');
    for (let run = 1; run < 101; run += 1) expect(JSON.stringify(await executeWagSegmentB(input))).toBe(baseline);
  }, 60_000);
});
