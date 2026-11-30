import { describe, expect, it } from "vitest";

import { resolveEffectiveArrangementConfig } from "../../domain/config";
import { digestIntentPlan } from "../../domain/digest/plans";
import { trackRoleSegmentId } from "../../domain/ids";
import type { PlacementRoleLock, VariantStageLocks } from "../../domain/locks";
import type { ArrangementIntentPlan } from "../../domain/plans";
import { loadFrozenWagAuthority } from "../authority";
import {
  planWagActivity,
  planWagAnchor,
  planWagIntent,
  prepareWagLifecycle,
  type WagLifecycleInput,
} from "../lifecycle";
import { assembleWagGeneration, type WagGenerationAssembly } from "../pipeline";
import { solveWagLocally } from "../solver";
import { validateWagAssembly, type WagAssemblyValidationReport } from "../validator";
import { buildRegressionInput } from "./build-input";
import { REGRESSION_SONGS, type RegressionConfig, type RegressionSong, type RegressionVoicing } from "./songs";

/**
 * Regression: when only one harmony track may sound (preset `simple`, or a user cap of one harmony track) and two
 * tracks are assigned, the Intent stage used to pick the track independently per phrase. Every one-track marginal
 * then missed an H1-required phrase, the assembler still called it `complete`, and the validator rejected the
 * assembly with `WAG_V1_PARTIAL_REQUIRED_COVERAGE / H1_ROLE_MISSING` (WAG §8.2, §23.2).
 */

const ALTO: RegressionVoicing = { low: "F3", high: "D5", comfortable: { low: "A3", high: "C5" } };
const TENOR: RegressionVoicing = { low: "C3", high: "A4", comfortable: { low: "D3", high: "G4" } };
const SOPRANO: RegressionVoicing = { low: "C4", high: "G5", comfortable: { low: "E4", high: "E5" } };

const TWO_TRACK_CONFIGS: readonly RegressionConfig[] = [
  { id: "sop+tenor", ranges: [SOPRANO, TENOR] },
  { id: "sop+alto", ranges: [SOPRANO, ALTO] },
  { id: "tenor+sop", ranges: [TENOR, SOPRANO] },
  { id: "alto+sop", ranges: [ALTO, SOPRANO] },
  { id: "alto+tenor", ranges: [ALTO, TENOR] },
  { id: "tenor+alto", ranges: [TENOR, ALTO] },
];

const noLocks: VariantStageLocks = { intent: [], activity: [], anchor: [], solver: [] };

function song(name: string): RegressionSong {
  const found = REGRESSION_SONGS.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`unknown regression song ${name}`);
  return found;
}

interface Generated {
  readonly intent: ArrangementIntentPlan;
  readonly assembly: WagGenerationAssembly;
  readonly validation: WagAssemblyValidationReport;
}

async function generate(input: WagLifecycleInput, intentOverride?: ArrangementIntentPlan): Promise<Generated> {
  let intent = intentOverride;
  if (!intent) {
    const planned = await planWagIntent(input);
    if (planned.status !== "complete") throw new Error(`intent blocked: ${planned.diagnostics.map((entry) => entry.code).join(",")}`);
    intent = planned.value;
  }
  const activity = await planWagActivity(input, intent);
  if (activity.status !== "complete") throw new Error(`activity blocked: ${activity.diagnostics.map((entry) => entry.code).join(",")}`);
  const anchor = await planWagAnchor(input, intent, activity.value);
  if (anchor.status !== "complete") throw new Error(`anchor blocked: ${anchor.diagnostics.map((entry) => entry.code).join(",")}`);
  const solver = await solveWagLocally(input, intent, activity.value, anchor.value);
  if (solver.status !== "complete") throw new Error(`solver blocked: ${solver.diagnostics.map((entry) => entry.code).join(",")}`);
  const assembly = await assembleWagGeneration(input, intent, activity.value, anchor.value, solver.value);
  const validation = await validateWagAssembly(input, intent, activity.value, anchor.value, assembly.result);
  return { intent, assembly, validation };
}

/** `track=role` per phrase in performance order, e.g. `["track:h2=lower", "track:h2=lower"]`. */
function rolesByPhrase(intent: ArrangementIntentPlan): readonly string[] {
  return intent.phraseIntents.map((phrase) =>
    phrase.trackRoles.map((role) => `${role.trackPlanId}=${role.placementRole}`).join("+"));
}

function candidateShape(assembly: WagGenerationAssembly): readonly string[] {
  return assembly.result.candidates.map((candidate) =>
    `${Object.keys(candidate.generatedEventsByTrack).join("+") || "lead-only"}:${candidate.candidateStatus}`);
}

function validationReasons(validation: WagAssemblyValidationReport): readonly string[] {
  return validation.diagnostics.map((entry) => `${entry.code}:${String(entry.details?.reason ?? "")}`);
}

/** The same input with a user cap of one harmony track (the effective config and its digest are re-resolved). */
async function withOneHarmonyTrackCap(input: WagLifecycleInput): Promise<WagLifecycleInput> {
  const authority = await loadFrozenWagAuthority();
  const userCaps = { ...input.userCaps, maxHarmonyTracks: 1 } as const;
  const effectiveConfig = await resolveEffectiveArrangementConfig({
    registry: authority.presetProfiles,
    expectedPresetProfileVersion: authority.presetProfiles.presetProfileVersion,
    mode: input.effectiveConfig.mode,
    presetId: input.effectiveConfig.presetId,
    userCaps,
    assignedEnabledHarmonyTrackCount: input.trackPlans.filter((track) => track.kind === "generated-harmony" && track.enabled).length,
  });
  return { ...input, userCaps, effectiveConfig };
}

function placementLock(
  input: WagLifecycleInput,
  phraseOrdinal: number,
  trackPlanId: string,
  placementRole: "upper" | "lower",
): PlacementRoleLock {
  return {
    id: `lk:${input.effectiveConfig.presetId}:placement:${phraseOrdinal}:${trackPlanId}`,
    kind: "placement-role",
    presetId: input.effectiveConfig.presetId,
    phraseId: input.source.phraseRegions[phraseOrdinal].id,
    trackPlanId,
    placementRole,
  };
}

describe("single harmony track selection across phrases (WAG §8.2, §23.2)", () => {
  it("keeps one track for the whole song under preset simple with two assigned tracks, and the validator accepts it", async () => {
    // Reproducer: before the fix the roles were ["track:h2=lower", "track:h1=upper"], both one-track marginals were
    // labelled complete, and validation failed twice with WAG_V1_PARTIAL_REQUIRED_COVERAGE / H1_ROLE_MISSING.
    const input = await buildRegressionInput(song("stepwise-C"), TWO_TRACK_CONFIGS[0], "simple");
    expect(input.effectiveConfig.maxHarmonyTracks).toBe(1);
    expect(input.source.phraseRegions).toHaveLength(2);

    const { intent, assembly, validation } = await generate(input);

    expect(intent.phraseIntents.map((phrase) => phrase.harmonyExpectation)).toEqual(["H1-required", "H1-required"]);
    expect(rolesByPhrase(intent)).toEqual(["track:h2=lower", "track:h2=lower"]);
    expect(validationReasons(validation)).toEqual([]);
    expect(validation.valid).toBe(true);
    expect(assembly.result.status).toBe("complete");
    expect(candidateShape(assembly)).toEqual(["track:h2:complete", "lead-only:partial"]);
    expect(assembly.defaultCandidateId).toBe(assembly.result.candidates[0].id);
  });

  it("selects exactly one track in every phrase for every corpus song and two-voice order under simple", async () => {
    for (const regressionSong of REGRESSION_SONGS) {
      for (const config of TWO_TRACK_CONFIGS) {
        const label = `${regressionSong.name}/${config.id}`;
        const { intent, assembly, validation } = await generate(await buildRegressionInput(regressionSong, config, "simple"));
        const tracks = new Set(intent.phraseIntents.flatMap((phrase) => phrase.trackRoles.map((role) => role.trackPlanId)));
        expect(tracks.size, label).toBe(1);
        for (const phrase of intent.phraseIntents) expect(phrase.trackRoles, label).toHaveLength(1);
        expect(validationReasons(validation), label).toEqual([]);
        expect(assembly.result.status, label).toBe("complete");
        expect(candidateShape(assembly), label).toEqual([`${[...tracks][0]}:complete`, "lead-only:partial"]);
      }
    }
  }, 600_000);

  it("applies the same rule when a user cap limits standard to one harmony track", async () => {
    const input = await withOneHarmonyTrackCap(await buildRegressionInput(song("stepwise-C"), TWO_TRACK_CONFIGS[0], "standard"));
    expect(input.effectiveConfig.maxHarmonyTracks).toBe(1);

    const { intent, assembly, validation } = await generate(input);

    const tracks = new Set(intent.phraseIntents.flatMap((phrase) => phrase.trackRoles.map((role) => role.trackPlanId)));
    expect(tracks.size).toBe(1);
    expect(validationReasons(validation)).toEqual([]);
    expect(assembly.result.status).toBe("complete");
  });

  it("lets a placement-role lock of a later phrase decide the track of the whole song", async () => {
    const base = await buildRegressionInput(song("stepwise-C"), TWO_TRACK_CONFIGS[0], "simple");
    const input: WagLifecycleInput = { ...base, locks: { ...noLocks, intent: [placementLock(base, 1, "track:h1", "upper")] } };

    const { intent, assembly, validation } = await generate(input);

    expect(rolesByPhrase(intent)).toEqual(["track:h1=upper", "track:h1=upper"]);
    expect(validationReasons(validation)).toEqual([]);
    expect(assembly.result.status).toBe("complete");
  });

  it("blocks at Intent when placement-role locks require two different tracks but only one may sound", async () => {
    const base = await buildRegressionInput(song("stepwise-C"), TWO_TRACK_CONFIGS[0], "simple");
    const input: WagLifecycleInput = {
      ...base,
      locks: { ...noLocks, intent: [placementLock(base, 0, "track:h2", "lower"), placementLock(base, 1, "track:h1", "upper")] },
    };

    const planned = await planWagIntent(input);

    expect(planned.status).toBe("blocked");
    if (planned.status !== "blocked") return;
    expect(planned.diagnostics).toEqual([expect.objectContaining({
      code: "TRACK_ROLE_CONFLICT",
      location: expect.objectContaining({ phraseId: base.source.phraseRegions[1].id }),
    })]);
  });
});

describe("assembler and validator agree on required H1 coverage (WAG §23.2, §23.3)", () => {
  it("labels a one-track marginal partial when its track has no role in an H1-required phrase", async () => {
    // An Intent plan that gives a different single track to each phrase (what the Intent stage produced before the
    // fix; still reachable through a stored plan). No one-track candidate covers both H1-required phrases.
    const input = await buildRegressionInput(song("stepwise-C"), TWO_TRACK_CONFIGS[0], "simple");
    const prepared = await prepareWagLifecycle(input);
    const planned = await planWagIntent(input);
    if (prepared.status !== "complete" || planned.status !== "complete") throw new Error("intent fixture failed");
    const mixedWithoutDigest: ArrangementIntentPlan = {
      ...planned.value,
      phraseIntents: planned.value.phraseIntents.map((phrase, phraseOrdinal) => phraseOrdinal === 1 ? {
        ...phrase,
        trackRoles: [{ id: trackRoleSegmentId("simple", 1, 1), phraseId: phrase.phraseId, trackPlanId: "track:h1", placementRole: "upper" as const }],
      } : phrase),
    };
    const mixed: ArrangementIntentPlan = {
      ...mixedWithoutDigest,
      intentPlanDigest: await digestIntentPlan(mixedWithoutDigest, prepared.value.ordinals),
    };
    expect(rolesByPhrase(mixed)).toEqual(["track:h2=lower", "track:h1=upper"]);

    const { assembly, validation } = await generate(input, mixed);

    expect(validationReasons(validation)).toEqual([]);
    expect(validation.valid).toBe(true);
    expect(assembly.result.status).toBe("partial");
    expect([...candidateShape(assembly)].sort()).toEqual(["lead-only:partial", "track:h1:partial", "track:h2:partial"]);
    for (const candidate of assembly.result.candidates) {
      expect(candidate.diagnostics.map((entry) => entry.code)).toEqual(["WAG_V1_PARTIAL_REQUIRED_COVERAGE"]);
    }
    const marginalDetails = assembly.result.candidates
      .filter((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)
      .map((candidate) => candidate.diagnostics[0].details);
    expect(marginalDetails).toEqual([
      expect.objectContaining({ missingPhraseCount: 1 }),
      expect.objectContaining({ missingPhraseCount: 1 }),
    ]);
  });
});
