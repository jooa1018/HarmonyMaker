import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import type { Diagnostic } from "../domain/diagnostics";
import type { ArrangementVariant, HarmonyProject } from "../domain/project";
import { importHarmonyProject } from "./project-transfer";
import { generateProjectVariant } from "./workspace";
import { regenerationNeededNotice, WAG_AUTHORITY_SUPERSEDED_REASON } from "./workspace-notices";

/** Real WAG 1.0.1 export: `standard` was generated under the superseded grammar, `simple` and `full` never were. */
const FIXTURE_PATH = "src/product/__fixtures__/wag-v1.0.1-generated-project.json";

async function importOldEngineProject(): Promise<HarmonyProject> {
  return importHarmonyProject(await readFile(join(process.cwd(), FIXTURE_PATH), "utf8"));
}

function variantOf(project: HarmonyProject, presetId: "simple" | "standard" | "full"): ArrangementVariant {
  const variant = project.variants[presetId];
  if (!variant) throw new Error(`missing ${presetId} variant`);
  return variant;
}

describe("regenerationNeededNotice", () => {
  it("selects the migration diagnostic of the reset variant in a real old-engine project", async () => {
    const project = await importOldEngineProject();
    const standard = variantOf(project, "standard");
    expect(standard.lifecycle).toBe("empty");

    const notice = regenerationNeededNotice(standard);
    expect(notice).toBe(standard.diagnostics[0]);
    expect(notice?.details?.reason).toBe(WAG_AUTHORITY_SUPERSEDED_REASON);
    expect(notice?.severity).toBe("warning");
    expect(notice?.messageKo).toContain("다시 생성");
  });

  it("gives no notice for variants that were never generated, or for a missing variant", async () => {
    const project = await importOldEngineProject();
    expect(regenerationNeededNotice(variantOf(project, "simple"))).toBeUndefined();
    expect(regenerationNeededNotice(variantOf(project, "full"))).toBeUndefined();
    expect(regenerationNeededNotice(undefined)).toBeUndefined();
  });

  it("gives no notice once the variant has been regenerated", async () => {
    const project = await importOldEngineProject();
    const outcome = await generateProjectVariant(project, "standard");
    expect(outcome.status).toBe("complete");
    const regenerated = variantOf(outcome.project, "standard");
    expect(regenerated.lifecycle).toBe("generation-attempted");
    expect(regenerationNeededNotice(regenerated)).toBeUndefined();
    // Regenerating one preset does not invent a notice for the others.
    expect(regenerationNeededNotice(variantOf(outcome.project, "simple"))).toBeUndefined();
  });

  it("keeps the notice while a blocked regeneration leaves the variant empty", async () => {
    const project = await importOldEngineProject();
    const standard = variantOf(project, "standard");
    const migration = standard.diagnostics[0];
    const blocking: Diagnostic = { id: "diag:blocked", code: "STAGE_LOCK_SCOPE_INVALID", severity: "error", messageKo: "잠금을 실현할 수 없습니다." };
    const blocked: ArrangementVariant = {
      lifecycle: "empty", presetId: "standard",
      lastBlockedAttempt: { stage: "generation", inputDigest: project.source.revisionDigest, diagnostics: [blocking] },
      diagnostics: [...standard.diagnostics, blocking],
    };
    expect(regenerationNeededNotice(blocked)).toBe(migration);
    // Position among the diagnostics does not matter.
    expect(regenerationNeededNotice({ ...blocked, diagnostics: [blocking, migration] })).toBe(migration);
  });

  it("ignores empty variants whose diagnostics have another reason or no details", async () => {
    const project = await importOldEngineProject();
    const migration = variantOf(project, "standard").diagnostics[0];
    const otherReason: Diagnostic = { ...migration, details: { ...migration.details, reason: "SOMETHING_ELSE" } };
    const { details, ...withoutDetails } = migration;
    expect(details?.reason).toBe(WAG_AUTHORITY_SUPERSEDED_REASON);
    expect(regenerationNeededNotice({ lifecycle: "empty", presetId: "standard", diagnostics: [otherReason, withoutDetails] })).toBeUndefined();
    expect(regenerationNeededNotice({ lifecycle: "empty", presetId: "standard", diagnostics: [] })).toBeUndefined();
  });

  it("ignores a variant that is not empty even if it still carries the migration diagnostic", async () => {
    const project = await importOldEngineProject();
    const migration = variantOf(project, "standard").diagnostics[0];
    const outcome = await generateProjectVariant(project, "standard");
    const regenerated = variantOf(outcome.project, "standard");
    expect(regenerationNeededNotice({ ...regenerated, diagnostics: [...regenerated.diagnostics, migration] })).toBeUndefined();
  });
});
