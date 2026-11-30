import { describe, expect, it } from "vitest";

import { fraction } from "../domain/fraction";
import type { ActivityLock, VariantStageLocks } from "../domain/locks";
import { musicalRange } from "../domain/time";
import { createWagFixtureInput, pitch } from "./fixtures";
import { planWagActivity, planWagAnchor, planWagIntent } from "./lifecycle";
import { assembleWagGeneration } from "./pipeline";
import { solveWagLocally } from "./solver";

const noLocks: VariantStageLocks = { intent: [], activity: [], anchor: [], solver: [] };

function musicalPayloads(events: readonly import("../domain/generation/model").GeneratedVoiceEvent[]) {
  return events.map((event) => event.kind === "rest" ? { kind: event.kind, range: event.range } : {
    kind: event.kind,
    range: event.range,
    pitch: event.pitch,
    tieStart: event.tieStart,
    tieStop: event.tieStop,
    lyricTokenIds: event.lyricTokenIds,
    source: event.source,
    originDirectiveId: event.originDirectiveId,
  });
}

async function run(input: Awaited<ReturnType<typeof createWagFixtureInput>>) {
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw new Error("intent failed");
  const activity = await planWagActivity(input, intent.value);
  if (activity.status !== "complete") throw new Error("activity failed");
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  if (anchor.status !== "complete") throw new Error("anchor failed");
  const solver = await solveWagLocally(input, intent.value, activity.value, anchor.value);
  if (solver.status !== "complete") throw new Error("solver failed");
  return assembleWagGeneration(input, intent.value, activity.value, anchor.value, solver.value);
}

describe("WAG v1.1 standalone-first candidate assembly", () => {
  it("retains complete Lead-only when harmonyExpectation is none", async () => {
    const assembly = await run(await createWagFixtureInput({ maxHarmonyTracks: 0 }));
    expect(assembly.result.status).toBe("complete");
    expect(assembly.result.candidates).toHaveLength(1);
    expect(assembly.result.candidates[0]).toMatchObject({
      candidateStatus: "complete",
      canonicalPathKey: "wag1-phrase-v1|tx=0",
      generatedEventsByTrack: {},
    });
    expect(assembly.defaultCandidateId).toBe(assembly.result.candidates[0].id);
  });

  it("keeps H1 complete and isolates the H1-required Lead-only partial diagnostic", async () => {
    const assembly = await run(await createWagFixtureInput({
      presetId: "simple",
      generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }],
      maxHarmonyTracks: 1,
    }));
    expect(assembly.result.status).toBe("complete");
    expect(assembly.result.diagnostics).toEqual([]);
    expect(assembly.result.candidates.map((candidate) => candidate.candidateStatus)).toEqual(["complete", "partial"]);
    expect(Object.keys(assembly.result.candidates[0].generatedEventsByTrack)).toEqual(["track:h1"]);
    expect(assembly.result.candidates[1].diagnostics).toEqual([
      expect.objectContaining({ code: "WAG_V1_PARTIAL_REQUIRED_COVERAGE" }),
    ]);
    expect(assembly.result.candidates[0].canonicalPathKey).toMatch(/^wag1-phrase-v1\|tx=2\|d=0,tr=1,/);
  });

  it("forms a pair only from immutable complete Upper and Lower marginals", async () => {
    const assembly = await run(await createWagFixtureInput({
      presetId: "standard",
      generatedRanges: [
        { low: pitch("D", 4), high: pitch("C", 6) },
        { low: pitch("C", 2), high: pitch("B", 3) },
      ],
      maxHarmonyTracks: 2,
    }));
    expect(assembly.result.status).toBe("complete");
    expect(assembly.result.candidates.map((candidate) => Object.keys(candidate.generatedEventsByTrack).length)).toEqual([2, 1, 1, 0]);
    expect(assembly.pairMetrics).toEqual(expect.objectContaining({
      dropoutParity: true,
      threeDistinctPitchDecisionCount: expect.any(Number),
    }));
    expect(assembly.pairMetrics!.threeDistinctPitchDecisionCount).toBeGreaterThanOrEqual(2);
    const pair = assembly.result.candidates[0];
    for (const marginal of assembly.result.candidates.filter((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)) {
      const trackId = Object.keys(marginal.generatedEventsByTrack)[0];
      expect(musicalPayloads(pair.generatedEventsByTrack[trackId])).toEqual(musicalPayloads(marginal.generatedEventsByTrack[trackId]));
    }
  });

  it("rejects an automatic one-note orphan below the perceptibility floor", async () => {
    const assembly = await run(await createWagFixtureInput({
      presetId: "simple",
      generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }],
      maxHarmonyTracks: 1,
      leadNotes: [{ onset: fraction(0), duration: fraction(1, 2), pitch: pitch("C", 4), lyric: "la" }],
    }));
    expect(assembly.marginals).toEqual([]);
    expect(assembly.rejections).toEqual([
      expect.objectContaining({ reason: "OPTIONAL_MARGINAL_NOT_PERCEPTIBLE", trackPlanIds: ["track:h1"] }),
    ]);
    expect(assembly.result.status).toBe("complete");
    expect(assembly.result.candidates).toHaveLength(1);
    expect(assembly.result.candidates[0].candidateStatus).toBe("complete");
  });

  it("is byte-deterministic for candidate IDs, order, metrics, and result digests", async () => {
    const input = await createWagFixtureInput({ presetId: "standard", maxHarmonyTracks: 2 });
    const [left, right] = await Promise.all([run(input), run(input)]);
    expect(JSON.stringify(right)).toBe(JSON.stringify(left));
  });

  it("counts generated NCT in the v1.1 metrics and keeps them out of the chord-tone Source respect (design §7.4, D30)", async () => {
    const assembly = await run(await createWagFixtureInput({
      presetId: "simple",
      generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }],
      maxHarmonyTracks: 1,
    }));
    const marginal = assembly.marginals[0];
    // Upper E4 F4* G4 C5: three chord-tone Anchor notes and one lead-parallel passing NCT that is resolved on time.
    expect(marginal.candidate?.metrics.sourceChordRespect).toMatchObject({ numerator: 3, denominator: 3, valueBp: 10000 });
    expect(marginal.candidate?.metrics.plannedNctResolution).toMatchObject({ numerator: 1, denominator: 1, valueBp: 10000 });
    expect(marginal.metrics).toMatchObject({
      generatedNctCount: 1, colourNctCount: 0, holdCount: 0, phraseFinalCount: 1, sourceChordRespect: { numerator: 3, denominator: 3 },
    });
    expect(marginal.metrics.generatedNctDuration).toEqual(fraction(1));
    expect(Object.keys(marginal.metrics)).not.toContain("legalContinuationCount");
    expect(Object.values(marginal.candidate!.generatedEventsByTrack).flat().filter((event) => event.kind === "note" && event.source === "planned-nct")).toHaveLength(1);
  });

  it("measures hold, third/sixth, and phrase-final shape of a line, and the pair's pitch-class and parallel motion", async () => {
    const assembly = await run(await createWagFixtureInput({
      presetId: "standard",
      generatedRanges: [
        { low: pitch("D", 4), high: pitch("C", 6) },
        { low: pitch("C", 2), high: pitch("B", 3) },
      ],
      maxHarmonyTracks: 2,
    }));
    const [lower, upper] = [assembly.marginals.find((entry) => entry.placementRole === "lower")!, assembly.marginals.find((entry) => entry.placementRole === "upper")!];
    // Lower G3 G3 G3 E3 under the lead C4 D4 E4 G4: two held repeats and a final major sixth below the lead.
    expect(lower.metrics.holdCount).toBe(2);
    expect(lower.metrics.holdDuration).toEqual(fraction(2));
    expect(lower.metrics.phraseFinalThirdSixthCount).toBe(1);
    expect(upper.metrics.generatedNctCount).toBe(1);
    expect(assembly.pairMetrics).toMatchObject({ fewerThanThreePitchClassDuration: fraction(1), jointMoveCount: 1, parallelPerfectCount: 0 });
  });

  it("computes exact split-grid and zero-denominator metrics", async () => {
    const base = await createWagFixtureInput({ presetId: "simple", generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }], maxHarmonyTracks: 1 });
    const restRange = musicalRange(
      { performanceMeasureIndex: 0, offset: fraction(1, 2) },
      { performanceMeasureIndex: 0, offset: fraction(1) },
    );
    const lock: ActivityLock = {
      id: "lk:simple:metrics:activity:0",
      kind: "activity",
      presetId: "simple",
      phraseId: base.source.phraseRegions[0].id,
      trackPlanId: "track:h1",
      range: restRange,
      activity: { state: "rest" },
    };
    const assembly = await run({ ...base, locks: { ...noLocks, activity: [lock] } });
    const marginal = assembly.marginals[0];
    expect(marginal.metrics.localRestDurationBp).toBe(1250);
    expect(marginal.candidate?.metrics.densityBySectionOccurrence[base.source.sectionOccurrences[0].id].participationCoverage.valueBp).toBe(8750);
    expect(marginal.candidate?.metrics.plannedNctResolution).toEqual({ numerator: 0, denominator: 0, valueBp: null, unavailableReason: "NO_EVALUABLE_ITEMS" });

    const noChord = await run(await createWagFixtureInput({ chords: [{ onset: fraction(0), symbol: "N.C." }], maxHarmonyTracks: 0 }));
    expect(noChord.result.candidates[0].metrics.sourceChordRespect).toEqual({ numerator: 0, denominator: 0, valueBp: null, unavailableReason: "NO_EVALUABLE_ITEMS" });
  });
});
