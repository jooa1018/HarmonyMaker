import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { APPLICATION_ALGORITHM_VERSION_REGISTRY } from "../app/algorithm-version-registry";
import { canonicalJson } from "../domain/digest/canonical";
import { validateHarmonyProject, type HarmonyProject } from "../domain/project";
import { MemoryLocalProjectStore } from "./local-project-store";
import { exportHarmonyProject, importHarmonyProject } from "./project-transfer";
import { loadProductExecutionRegistry } from "./registry";
import { generateProjectVariant } from "./workspace";

/**
 * M0 export of a real WAG 1.0.1 project: default one-measure fixture source (C D E G over C), assignments for the
 * Lead and two harmony performers, `standard` generated under grammar-v1.0.1 with 4 candidates, 1 OutputEdit and
 * 1 EditedSnapshot, `simple` and `full` still empty, and no locks (so regeneration is not blocked by a stale lock).
 */
const FIXTURE_PATH = "src/product/__fixtures__/wag-v1.0.1-generated-project.json";
const FIXTURE_BYTES = 45_682;
const FIXTURE_SHA256 = "1e3f66e01e078badb9d4069ecf0e773063d65f48f1c199c6e9a303a8d5222da6";

const PRESERVED_KEYS = [
  "schemaVersion", "source", "chordTimelineState", "sourceLeadAtomizationState", "presetProfiles",
  "performers", "trackPlans", "assignments", "settings", "locksByPreset", "selectedPresetId",
] as const;

async function readFixture(): Promise<string> {
  return readFile(join(process.cwd(), FIXTURE_PATH), "utf8");
}

type RawProject = Record<string, unknown> & { variants: Record<string, Record<string, unknown>> };

async function rawFixture(): Promise<RawProject> {
  return JSON.parse(await readFixture()) as RawProject;
}

function importable(raw: unknown): string {
  return JSON.stringify(raw);
}

function standardVariant(project: HarmonyProject) {
  const variant = project.variants.standard;
  if (!variant) throw new Error("missing standard variant");
  return variant;
}

describe("WAG 1.0.1 project fixture", () => {
  it("is the unmodified real export from the WAG 1.0.1 engine", async () => {
    const encoded = await readFixture();
    expect(Buffer.byteLength(encoded)).toBe(FIXTURE_BYTES);
    expect(createHash("sha256").update(encoded).digest("hex")).toBe(FIXTURE_SHA256);
    const raw = await rawFixture();
    expect(raw.schemaVersion).toBe(9);
    const standard = raw.variants.standard as { lifecycle: string; intentPlan: { grammarVersion: string }; generationResult: { candidates: unknown[] }; outputEdits: unknown[]; editedSnapshots: unknown[] };
    expect(standard.lifecycle).toBe("generation-attempted");
    expect(standard.intentPlan.grammarVersion).toBe("grammar-v1.0.1");
    expect(standard.generationResult.candidates).toHaveLength(4);
    expect(standard.outputEdits).toHaveLength(1);
    expect(standard.editedSnapshots).toHaveLength(1);
    expect(raw.variants.simple.lifecycle).toBe("empty");
    expect(raw.variants.full.lifecycle).toBe("empty");
    expect(APPLICATION_ALGORITHM_VERSION_REGISTRY.grammarVersion).toBe("grammar-v1.1.0");
  });
});

describe("importHarmonyProject migration of superseded WAG variants", () => {
  it("is needed: integrity validation alone rejects the real WAG 1.0.1 export under the WAG 1.1 registry", async () => {
    const validation = await validateHarmonyProject(await rawFixture(), await loadProductExecutionRegistry());
    expect(validation.status).toBe("blocked");
  });

  it("opens a real WAG 1.0.1 export without throwing and resets only the generated variant, honestly", async () => {
    const raw = await rawFixture();
    const project = await importHarmonyProject(await readFixture());

    const standard = standardVariant(project);
    expect(standard.lifecycle).toBe("empty");
    expect(Object.keys(standard).sort()).toEqual(["diagnostics", "lifecycle", "presetId"]);
    expect(standard.presetId).toBe("standard");
    expect(standard.diagnostics).toHaveLength(1);
    const [diagnostic] = standard.diagnostics;
    expect(diagnostic).toMatchObject({
      code: "ALGORITHM_CONFIG_MISMATCH",
      severity: "warning",
      details: {
        stage: "migration",
        reason: "WAG_AUTHORITY_SUPERSEDED",
        previousGrammarVersion: "grammar-v1.0.1",
        previousLifecycle: "generation-attempted",
        discardedCandidateCount: 4,
        discardedOutputEditCount: 1,
        discardedEditedSnapshotCount: 1,
      },
    });
    expect(diagnostic.location).toBeUndefined();
    expect(Object.keys(diagnostic.details ?? {}).sort()).toEqual([
      "discardedCandidateCount", "discardedEditedSnapshotCount", "discardedOutputEditCount",
      "previousGrammarVersion", "previousLifecycle", "reason", "stage",
    ]);
    expect(diagnostic.messageKo).toContain("WAG 1.1");

    // Variants that were never generated are not touched.
    expect(project.variants.simple).toEqual({ lifecycle: "empty", presetId: "simple", diagnostics: [] });
    expect(project.variants.full).toEqual({ lifecycle: "empty", presetId: "full", diagnostics: [] });
    expect(Object.keys(project.variants).sort()).toEqual(Object.keys(raw.variants).sort());

    // Everything outside the variants survives byte-for-byte (canonical encoding).
    for (const key of PRESERVED_KEYS) {
      expect(canonicalJson((project as unknown as Record<string, unknown>)[key]), key).toBe(canonicalJson(raw[key]));
    }
  });

  it("resets a fresh, never-generated variant that was planned under the superseded grammar", async () => {
    const raw = await rawFixture();
    const { intentPlan } = raw.variants.standard;
    raw.variants.standard = { lifecycle: "intent-ready", presetId: "standard", diagnostics: [], intentPlan };
    const project = await importHarmonyProject(importable(raw));
    const standard = standardVariant(project);
    expect(standard.lifecycle).toBe("empty");
    expect(standard.diagnostics).toHaveLength(1);
    expect(standard.diagnostics[0].details).toMatchObject({
      reason: "WAG_AUTHORITY_SUPERSEDED",
      previousGrammarVersion: "grammar-v1.0.1",
      previousLifecycle: "intent-ready",
      discardedCandidateCount: 0,
      discardedOutputEditCount: 0,
      discardedEditedSnapshotCount: 0,
    });
  });

  it("is idempotent: export then import keeps the reset variant and does not reset again", async () => {
    const imported = await importHarmonyProject(await readFixture());
    const exported = await exportHarmonyProject(imported);
    const encoded = JSON.parse(exported) as RawProject;
    expect(encoded.variants.standard.lifecycle).toBe("empty");
    expect(exported).not.toContain('"grammarVersion":"grammar-v1.0.1"');
    const again = await importHarmonyProject(exported);
    expect(canonicalJson(again)).toBe(canonicalJson(imported));
    expect(standardVariant(again).diagnostics).toHaveLength(1);
    expect(await exportHarmonyProject(again)).toBe(exported);
  });

  it("regenerates the reset variant under WAG 1.1 and drops the migration diagnostic", async () => {
    const imported = await importHarmonyProject(await readFixture());
    const outcome = await generateProjectVariant(imported, "standard");
    expect(outcome.status).toBe("complete");
    if (outcome.status === "blocked") return;
    const variant = standardVariant(outcome.project);
    if (variant.lifecycle !== "generation-attempted") throw new Error("regeneration did not produce a generated variant");
    expect(variant.intentPlan.grammarVersion).toBe("grammar-v1.1.0");
    expect(variant.intentPlan.grammarVersion).toBe(APPLICATION_ALGORITHM_VERSION_REGISTRY.grammarVersion);
    expect(variant.generationResult.candidates.length).toBeGreaterThan(0);
    expect(variant.generationResult.candidates.every((candidate) => candidate.canonicalPathKey.startsWith("wag1-phrase-v1|"))).toBe(true);
    expect(variant.diagnostics.some((diagnostic) => diagnostic.details?.reason === "WAG_AUTHORITY_SUPERSEDED")).toBe(false);
    expect(outcome.project.locksByPreset).toEqual(imported.locksByPreset);

    const reloaded = await importHarmonyProject(await exportHarmonyProject(outcome.project));
    expect(canonicalJson(reloaded)).toBe(canonicalJson(outcome.project));
  });

  it("keeps preserved locks and blocks honestly when a lock cannot be realized under WAG 1.1", async () => {
    const raw = await rawFixture();
    const phraseId = (raw.source as { phraseRegions: { id: string }[] }).phraseRegions[0].id;
    const lock = {
      id: "lk:standard:ui:solver:0", kind: "pitch", presetId: "standard", phraseId, trackPlanId: "track:h1",
      position: { performanceMeasureIndex: 0, offset: { n: 0, d: 1 } }, pitch: { step: "C", alter: 0, octave: 9 },
    };
    (raw.locksByPreset as Record<string, { solver: unknown[] }>).standard.solver = [lock];
    const imported = await importHarmonyProject(importable(raw));
    expect((imported.locksByPreset.standard?.solver ?? [])).toEqual([lock]);
    expect(standardVariant(imported).lifecycle).toBe("empty");

    const outcome = await generateProjectVariant(imported, "standard");
    expect(outcome.status).toBe("blocked");
    expect(outcome.project.locksByPreset.standard?.solver).toEqual([lock]);
    const variant = standardVariant(outcome.project);
    expect(variant.lifecycle).toBe("empty");
    expect(variant.lastBlockedAttempt?.stage).toBe("generation");
  });

  it("round-trips the migrated project through the local project store", async () => {
    const imported = await importHarmonyProject(await readFixture());
    const store = new MemoryLocalProjectStore();
    await store.save({ projectId: "migrated", updatedAt: "2026-11-30T00:00:00.000Z", project: imported });
    const loaded = await store.load("migrated");
    expect(loaded?.updatedAt).toBe("2026-11-30T00:00:00.000Z");
    expect(canonicalJson(loaded?.project)).toBe(canonicalJson(imported));
    expect(loaded?.project.variants.standard?.diagnostics[0]?.details?.reason).toBe("WAG_AUTHORITY_SUPERSEDED");
  });
});

describe("importHarmonyProject keeps every other mismatch an integrity failure (no silent repair)", () => {
  it("does not reset a grammar version that is not a known superseded value", async () => {
    const raw = await rawFixture();
    (raw.variants.standard.intentPlan as Record<string, unknown>).grammarVersion = "grammar-v0.9";
    await expect(importHarmonyProject(importable(raw))).rejects.toThrow("PROJECT_INTEGRITY_INVALID");
  });

  it("does not reset a generated variant that lost its intent plan or whose grammar version is not text", async () => {
    const missing = await rawFixture();
    delete missing.variants.standard.intentPlan;
    await expect(importHarmonyProject(importable(missing))).rejects.toThrow("PROJECT_INTEGRITY_INVALID");

    const typed = await rawFixture();
    (typed.variants.standard.intentPlan as Record<string, unknown>).grammarVersion = 101;
    await expect(importHarmonyProject(importable(typed))).rejects.toThrow("PROJECT_INTEGRITY_INVALID");
  });

  it("does not let the reset hide corruption outside the reset variant", async () => {
    const raw = await rawFixture();
    const measure = (raw.source as { sourceMeasures: { leadEvents: { pitch?: { octave: number } }[] }[] }).sourceMeasures[0];
    const lead = measure.leadEvents.find((event) => event.pitch !== undefined);
    if (!lead?.pitch) throw new Error("fixture lead note missing");
    lead.pitch.octave += 1;
    await expect(importHarmonyProject(importable(raw))).rejects.toThrow("PROJECT_INTEGRITY_INVALID");
  });

  it("still rejects malformed files and unsupported schema versions", async () => {
    await expect(importHarmonyProject("{")).rejects.toThrow("PROJECT_FILE_MALFORMED");
    const raw = await rawFixture();
    raw.schemaVersion = 8;
    await expect(importHarmonyProject(importable(raw))).rejects.toThrow("PROJECT_INTEGRITY_INVALID");
  });
});
