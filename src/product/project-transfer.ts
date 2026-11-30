import { canonicalJson } from "../domain/digest/canonical";
import { createDiagnostics } from "../domain/diagnostics";
import { validateHarmonyProject, type HarmonyProject } from "../domain/project";
import { isPlainRecord } from "../domain/validation";
import { loadFrozenWagAuthority } from "../grammar/authority";
import { loadProductExecutionRegistry } from "./registry";
import { exactJson } from "../import/workspace/encoding";

// One verified serialized value per module realm. This reuses content
// validation across file import -> saveNew -> load, never authorization or an
// external snapshot flag. No project graph is shared with a caller.
const MAX_VERIFIED_PROJECT_CHARS = 16_000_000;
let verifiedTransfer: { readonly encoded: string; readonly registryKey: string } | undefined;
function rememberTransfer(project: HarmonyProject, encoded: string, exact: string, registryKey: string): void {
  // Edited snapshots need graph-local attestations established by the normal
  // validator on every import. Serialized equality cannot supply that authority.
  if(Object.values(project.variants).some(variant=>variant.lifecycle==='generation-attempted'
    && (variant.editedSnapshots.length>0 || variant.outputEdits.length>0)))return;
  if(encoded.length>MAX_VERIFIED_PROJECT_CHARS){verifiedTransfer=undefined;return;}
  // Canonical NFC must not turn a different opaque proof/evidence string into
  // the previously verified bytes. Noncanonical originals use full validation.
  if(encoded===exact)verifiedTransfer={encoded,registryKey};
}
function captureProject(project: HarmonyProject) {
  try {
    const exact=exactJson(project),canonical=canonicalJson(project);
    return {exact,canonical};
  }catch{throw new RangeError("PROJECT_INTEGRITY_INVALID");}
}
function ensureUnchanged(project: HarmonyProject, captured: {exact:string;canonical:string}):void {
  try{if(exactJson(project)===captured.exact&&canonicalJson(project)===captured.canonical)return;}catch{}
  throw new RangeError("PROJECT_MUTATED_DURING_EXPORT");
}

function nestedValue(value: unknown, ...keys: readonly string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (!isPlainRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

function migrateMissingCandidateHarmonyRoles(value: unknown): unknown {
  if (!isPlainRecord(value) || value.schemaVersion !== 9 || !isPlainRecord(value.variants)) return value;
  let changed = false;
  const variants = Object.fromEntries(Object.entries(value.variants).map(([presetId, variant]) => {
    if (!isPlainRecord(variant) || variant.lifecycle !== "generation-attempted" || "candidateHarmonyRoles" in variant) {
      return [presetId, variant];
    }
    changed = true;
    const { activeArrangement, ...withoutActiveArrangement } = variant;
    void activeArrangement;
    const previousArtifactDigests = [
      nestedValue(variant, "intentPlan", "intentPlanDigest"),
      nestedValue(variant, "activityPlan", "activityPlanDigest"),
      nestedValue(variant, "anchorPlan", "anchorPlanDigest"),
      nestedValue(variant, "generationResult", "digests", "generationInputDigest"),
    ].filter((digest): digest is string => typeof digest === "string");
    return [presetId, {
      ...withoutActiveArrangement,
      candidateHarmonyRoles: [],
      staleness: variant.staleness ?? {
        staleFrom: "generation",
        staleDiagnosticIds: [],
        previousArtifactDigests,
      },
    }];
  }));
  return changed ? { ...value, variants } : value;
}

/**
 * WAG grammar versions whose stored variants are known to be superseded by the current frozen authority.
 * Only these are reset on import (design §8.3); any other grammar mismatch stays an integrity failure.
 */
const SUPERSEDED_WAG_GRAMMAR_VERSIONS: readonly string[] = ["grammar-v1.0.1"];

function supersededGrammarVersion(variant: unknown): string | undefined {
  if (!isPlainRecord(variant) || variant.lifecycle === "empty") return undefined;
  const previous = nestedValue(variant, "intentPlan", "grammarVersion");
  return typeof previous === "string" && SUPERSEDED_WAG_GRAMMAR_VERSIONS.includes(previous) ? previous : undefined;
}

/**
 * Pre-validation migration: a variant generated under a superseded WAG grammar version is reset to `empty`
 * with one warning diagnostic. Everything outside the variant (source, chords, atomization, performers,
 * assignments, locks, settings) is left untouched, and the reset variant's own plans, candidates, edits,
 * snapshots, active arrangement, blocked attempt and diagnostics are discarded. Variants whose grammar version is
 * not a known superseded value are returned as-is so forged or corrupt data still fails project integrity.
 */
async function resetSupersededWagVariants(value: unknown): Promise<unknown> {
  if (!isPlainRecord(value) || value.schemaVersion !== 9 || !isPlainRecord(value.variants)) return value;
  const variants = value.variants;
  if (!Object.values(variants).some((variant) => supersededGrammarVersion(variant) !== undefined)) return value;
  const registry = (await loadFrozenWagAuthority()).diagnostics;
  const count = (field: unknown): number => Array.isArray(field) ? field.length : 0;
  const entries = await Promise.all(Object.entries(variants).map(async ([key, variant]) => {
    const previousGrammarVersion = supersededGrammarVersion(variant);
    if (previousGrammarVersion === undefined || !isPlainRecord(variant)) return [key, variant] as const;
    const generation = isPlainRecord(variant.generationResult) ? variant.generationResult : undefined;
    const diagnostics = await createDiagnostics([{
      code: "ALGORITHM_CONFIG_MISMATCH",
      severity: "warning",
      messageKo: "이전 편곡 엔진(WAG 1.0.1)으로 만든 결과는 WAG 1.1에서 다시 생성해야 합니다. 원본·가수·잠금 설정은 유지되었습니다.",
      details: {
        stage: "migration",
        reason: "WAG_AUTHORITY_SUPERSEDED",
        previousGrammarVersion,
        previousLifecycle: String(variant.lifecycle),
        discardedCandidateCount: count(generation?.candidates),
        discardedOutputEditCount: count(variant.outputEdits),
        discardedEditedSnapshotCount: count(variant.editedSnapshots),
      },
    }], registry);
    return [key, { lifecycle: "empty", presetId: variant.presetId, diagnostics }] as const;
  }));
  return { ...value, variants: Object.fromEntries(entries) };
}

export async function exportHarmonyProject(project: HarmonyProject): Promise<string> {
  const captured=captureProject(project),registry=structuredClone(await loadProductExecutionRegistry()),registryKey=canonicalJson(registry);
  const hit=verifiedTransfer;
  if(hit?.encoded===captured.exact&&hit.registryKey===registryKey) {
    ensureUnchanged(project,captured);return hit.encoded;
  }
  ensureUnchanged(project,captured);
  const validation = await validateHarmonyProject(project, registry);
  if (validation.status !== "complete") throw new RangeError("PROJECT_INTEGRITY_INVALID");
  ensureUnchanged(project,captured);
  rememberTransfer(project,captured.canonical,captured.exact,registryKey);
  return captured.canonical;
}

export async function importHarmonyProject(encoded: string): Promise<HarmonyProject> {
  let value: unknown;
  try { value = JSON.parse(encoded); } catch { throw new RangeError("PROJECT_FILE_MALFORMED"); }
  const registry=structuredClone(await loadProductExecutionRegistry()),registryKey=canonicalJson(registry),hit=verifiedTransfer;
  if(hit?.encoded===encoded&&hit.registryKey===registryKey)return value as HarmonyProject;
  const validation = await validateHarmonyProject(migrateMissingCandidateHarmonyRoles(await resetSupersededWagVariants(value)), registry);
  if (validation.status !== "complete") throw new RangeError("PROJECT_INTEGRITY_INVALID");
  rememberTransfer(validation.value,canonicalJson(validation.value),exactJson(validation.value),registryKey);
  return validation.value;
}
