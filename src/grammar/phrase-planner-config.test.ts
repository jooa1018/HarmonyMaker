import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { binaryDigest, semanticDigest } from "../domain/digest/canonical";
import { fraction } from "../domain/fraction";
import { FROZEN_WAG_AUTHORITY, loadFrozenWagAuthority } from "./authority";
import { loadPhrasePlannerConfig, parsePhrasePlannerConfig } from "./phrase-planner-config";
import grammarPayload from "./worship-arrangement-grammar-v1.1.0.canonical.json";

const CONFIG_PATH = "src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json";

function mutated(path: readonly (string | number)[], value: unknown): unknown {
  const copy = structuredClone(grammarPayload) as Record<string, unknown>;
  let cursor: Record<string, unknown> = copy;
  path.slice(0, -1).forEach((key) => { cursor = cursor[key as string] as Record<string, unknown>; });
  const last = path[path.length - 1] as string;
  if (value === undefined) delete cursor[last];
  else cursor[last] = value;
  return copy;
}

describe("WAG v1.1.0 grammar config artifact", () => {
  it("is the frozen byte sequence: sha256, size, LF endings, trailing newline", async () => {
    const bytes = await readFile(join(process.cwd(), CONFIG_PATH));
    expect(await binaryDigest(bytes)).toBe("ab5172d5d1e202fbd373bc68e75df2e4382b27fafcceb10aaa471528a4120b31");
    expect(bytes.length).toBe(23092);
    expect(bytes.includes(13)).toBe(false);
    expect(bytes[bytes.length - 1]).toBe(10);
  });

  it("has the frozen semantic digest, pinned by the frozen WAG authority", async () => {
    expect(await semanticDigest(JSON.parse(await readFile(join(process.cwd(), CONFIG_PATH), "utf8"))))
      .toBe("74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f");
    expect(FROZEN_WAG_AUTHORITY.grammarConfigDigest).toBe("74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f");
    expect(await semanticDigest(grammarPayload)).toBe(FROZEN_WAG_AUTHORITY.grammarConfigDigest);
    expect(grammarPayload.semanticVersion).toBe("1.1.0");
    expect(grammarPayload.grammarVersion).toBe("grammar-v1.1.0");
    expect(FROZEN_WAG_AUTHORITY.grammarVersion).toBe(grammarPayload.grammarVersion);
  });

  it("is the config the planner actually reads: the authority's grammarConfig, not a second import", async () => {
    const authority = await loadFrozenWagAuthority();
    expect(authority.grammarConfigDigest).toBe(FROZEN_WAG_AUTHORITY.grammarConfigDigest);
    expect(authority.grammarConfig).toBe(grammarPayload);
    expect(await loadPhrasePlannerConfig()).toEqual(parsePhrasePlannerConfig(authority.grammarConfig));
    const source = await readFile(join(process.cwd(), "src/grammar/phrase-planner-config.ts"), "utf8");
    expect(source).not.toMatch(/\.canonical\.json/u);
    expect(source).toMatch(/loadFrozenWagAuthority/u);
  });
});

describe("phrase planner config view", () => {
  it("exposes exactly the design cost tables and policies (§2.6, §2.8, Appendix A)", async () => {
    const config = await loadPhrasePlannerConfig();
    expect(config.verticalIntervalCostBySemitoneClass).toEqual([7, 13, 9, 0, 0, 5, 5, 5, 0, 0, 9, 13]);
    expect(config.leapCostByMotionSemitones).toEqual([0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32, 38]);
    expect(config.preferredLeapExcessCostPerSemitone).toBe(2);
    expect(config.stepLeadLeapSurcharge).toEqual({ motion3To4: 2, motion5Plus: 5 });
    expect(config.obliqueMotionCost).toBe(1);
    expect(config.parallelPerfectWithLeadCost).toBe(6);
    expect(config.distanceCost).toEqual({ from10To12SemitonesPerWeight: 2, over12SemitonesPerWeight: 3 });
    expect(config.rangeCost).toEqual({ outsideComfortablePerWeight: 3, outsidePreferredInsideComfortablePerWeight: 1 });
    expect(config.sourceColorPolicyCostPerWeight).toBe(4);
    expect(config.durationWeight).toEqual({ belowOnePrimaryPulse: 1, atLeastOnePrimaryPulse: 2, atLeastTwoPrimaryPulses: 3 });
    expect(config.metricStrengthWeight).toEqual({ strong: 1, weak: 0 });
    expect(config.strongOnsetsByMeter).toEqual({
      "2/4": [fraction(0)],
      "4/4": [fraction(0), fraction(2)],
      "6/8": [fraction(0), fraction(3, 2)],
    });
    expect(config.phraseFinal).toEqual({ notChordToneGenericThirdOrSixthCost: 4, approachMotion3To4Cost: 2, approachMotion5PlusCost: 6 });
    expect(config.phraseEntry).toEqual({ enabled: true, beyondTwelveSemitonesPerSemitone: 4 });
    expect(config.candidateKindOrdinal).toEqual({ CHORD_TONE: 0, LEAD_PARALLEL_NCT: 1, COLOUR_PARALLEL_NCT: 2 });
    expect(config.generatedNct).toEqual({
      leadParallelCost: 1,
      colourParallel: { costBase: 2, costPerWeight: 1 },
      presetEnablement: {
        simple: { leadParallel: true, colourParallel: false },
        standard: { leadParallel: true, colourParallel: false },
        full: { leadParallel: true, colourParallel: true },
      },
      maxDurationPrimaryPulses: 1,
      thirdSemitones: [3, 4],
      sixthSemitones: [8, 9],
      diatonicStep: { genericInterval: 2, semitones: [1, 2] },
    });
    expect(config.pairConditioning).toEqual({
      primaryPlacementRole: "upper",
      conditionedPlacementRole: "lower",
      samePitchClassCostPerWeight: 5,
      spacing: { thresholdSemitones: 19, costPerWeight: 3 },
      harmonicSecondCostPerWeight: 6,
      parallelUnisonOrOctaveCost: 14,
      parallelFifthCost: 6,
    });
  });

  it("is memoized, immutable, and agrees with a fresh parse of the same payload", async () => {
    const config = await loadPhrasePlannerConfig();
    expect(await loadPhrasePlannerConfig()).toBe(config);
    expect(parsePhrasePlannerConfig(grammarPayload)).toEqual(config);
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.leapCostByMotionSemitones)).toBe(true);
    expect(Object.isFrozen(config.generatedNct.presetEnablement.full)).toBe(true);
  });

  it("keeps every cost a non-negative safe integer (no float, no negative)", async () => {
    const config = await loadPhrasePlannerConfig();
    const numbers: number[] = [];
    const visit = (value: unknown): void => {
      if (typeof value === "number") numbers.push(value);
      else if (Array.isArray(value)) value.forEach(visit);
      else if (typeof value === "object" && value !== null) Object.values(value).forEach(visit);
    };
    visit({ ...config, strongOnsetsByMeter: undefined });
    expect(numbers.length).toBeGreaterThan(40);
    expect(numbers.every((value) => Number.isSafeInteger(value) && value >= 0)).toBe(true);
  });

  it("rejects malformed shapes", () => {
    const reject = (path: readonly (string | number)[], value: unknown): void => {
      expect(() => parsePhrasePlannerConfig(mutated(path, value)), JSON.stringify([path, value])).toThrow("PHRASE_PLANNER_CONFIG_INVALID");
    };
    // Array lengths.
    reject(["phrasePlanner", "verticalIntervalCostBySemitoneClass"], [7, 13, 9, 0, 0, 5, 5, 5, 0, 0, 9]);
    reject(["phrasePlanner", "verticalIntervalCostBySemitoneClass"], [7, 13, 9, 0, 0, 5, 5, 5, 0, 0, 9, 13, 0]);
    reject(["phrasePlanner", "leapCostByMotionSemitones"], [0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32]);
    reject(["phrasePlanner", "leapCostByMotionSemitones"], [0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32, 38, 44]);
    // Negative, fractional, and unsafe numbers.
    reject(["phrasePlanner", "obliqueMotionCost"], -1);
    reject(["phrasePlanner", "obliqueMotionCost"], 1.5);
    reject(["phrasePlanner", "obliqueMotionCost"], "1");
    reject(["phrasePlanner", "parallelPerfectWithLeadCost"], Number.MAX_SAFE_INTEGER + 2);
    reject(["phrasePlanner", "leapCostByMotionSemitones", 4], -4);
    reject(["phrasePlanner", "verticalIntervalCostBySemitoneClass", 1], 13.5);
    reject(["phrasePlanner", "stepLeadLeapSurcharge", "motion5Plus"], null);
    reject(["pairConditioning", "parallelUnisonOrOctaveCost"], -14);
    reject(["generatedNct", "maxDurationPrimaryPulses"], 0);
    // Preset enablement keys and flags.
    reject(["generatedNct", "presetEnablement", "full"], undefined);
    reject(["generatedNct", "presetEnablement", "extreme"], { leadParallel: true, colourParallel: true });
    reject(["generatedNct", "presetEnablement", "simple", "leadParallel"], 1);
    reject(["generatedNct", "presetEnablement", "standard", "colourParallel"], undefined);
    // Missing sections and policy literals.
    reject(["phrasePlanner"], undefined);
    reject(["generatedNct"], undefined);
    reject(["pairConditioning"], undefined);
    reject(["phrasePlanner", "costDomain"], "float");
    reject(["phrasePlanner", "candidateOrdinalOrder"], ["leadDistanceSemitones", "candidateKindOrdinal", "chordToneCanonicalOrdinal", "canonicalPitchTuple"]);
    reject(["phrasePlanner", "candidateKindOrdinal", "COLOUR_PARALLEL_NCT"], 1);
    reject(["phrasePlanner", "strongOnsetsByMeter", "4/4"], ["0/1", "two"]);
    reject(["phrasePlanner", "strongOnsetsByMeter", "3/4"], ["0/1"]);
    reject(["phrasePlanner", "phraseEntry", "costTable"], "other");
    reject(["pairConditioning", "primaryPlacementRole"], "middle");
    reject(["pairConditioning", "conditionedPlacementRole"], "upper");
    reject(["generatedNct", "intervalToLead", "thirdSemitones"], [4, 3]);
    reject(["generatedNct", "intervalToLead", "sixthSemitones"], [8]);
  });

  it("rejects non-record input", () => {
    expect(() => parsePhrasePlannerConfig(null)).toThrow("PHRASE_PLANNER_CONFIG_INVALID");
    expect(() => parsePhrasePlannerConfig([])).toThrow("PHRASE_PLANNER_CONFIG_INVALID");
    expect(() => parsePhrasePlannerConfig({})).toThrow("PHRASE_PLANNER_CONFIG_INVALID");
  });
});
