import type { ArrangementPresetId } from "../domain/config";
import { fraction, type Fraction } from "../domain/fraction";
import type { VocalPlacementRole } from "../domain/performer";
import { loadFrozenWagAuthority } from "./authority";

/**
 * Typed, shape-validated view over the `phrasePlanner`, `generatedNct`, and `pairConditioning` keys of the
 * frozen WAG v1.1.0 grammar config (design: docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md §6.1 and the
 * key list at the end of Appendix A). Every planner constant is read from here, never duplicated in code, so the
 * WAG config digest binds the values that are actually used.
 *
 * The config is read from `loadFrozenWagAuthority().grammarConfig`, which verifies the frozen semantic digest
 * (`FROZEN_WAG_AUTHORITY.grammarConfigDigest`) before it returns; this module never imports the JSON file itself.
 */

export type PlannerMeterKey = "2/4" | "4/4" | "6/8";
export type PlannerCandidateKindName = "CHORD_TONE" | "LEAD_PARALLEL_NCT" | "COLOUR_PARALLEL_NCT";

export interface PresetNctEnablement {
  readonly leadParallel: boolean;
  readonly colourParallel: boolean;
}

export interface PhrasePlannerConfig {
  /** Cost per weight unit, indexed by `|candidate - lead| mod 12` (length 12). */
  readonly verticalIntervalCostBySemitoneClass: readonly number[];
  /** Base leap cost, indexed by motion in semitones 0..12 (length 13). */
  readonly leapCostByMotionSemitones: readonly number[];
  readonly preferredLeapExcessCostPerSemitone: number;
  readonly stepLeadLeapSurcharge: { readonly motion3To4: number; readonly motion5Plus: number };
  readonly obliqueMotionCost: number;
  readonly parallelPerfectWithLeadCost: number;
  readonly distanceCost: { readonly from10To12SemitonesPerWeight: number; readonly over12SemitonesPerWeight: number };
  readonly rangeCost: { readonly outsideComfortablePerWeight: number; readonly outsidePreferredInsideComfortablePerWeight: number };
  readonly sourceColorPolicyCostPerWeight: number;
  readonly durationWeight: {
    readonly belowOnePrimaryPulse: number;
    readonly atLeastOnePrimaryPulse: number;
    readonly atLeastTwoPrimaryPulses: number;
  };
  readonly metricStrengthWeight: { readonly strong: number; readonly weak: number };
  /** Strong onset offsets inside a measure, in quarter notes, per supported meter. */
  readonly strongOnsetsByMeter: Readonly<Record<PlannerMeterKey, readonly Fraction[]>>;
  readonly phraseFinal: {
    readonly notChordToneGenericThirdOrSixthCost: number;
    readonly approachMotion3To4Cost: number;
    readonly approachMotion5PlusCost: number;
  };
  readonly phraseEntry: { readonly enabled: boolean; readonly beyondTwelveSemitonesPerSemitone: number };
  readonly candidateKindOrdinal: Readonly<Record<PlannerCandidateKindName, number>>;
  readonly generatedNct: {
    readonly leadParallelCost: number;
    readonly colourParallel: { readonly costBase: number; readonly costPerWeight: number };
    readonly presetEnablement: Readonly<Record<ArrangementPresetId, PresetNctEnablement>>;
    readonly maxDurationPrimaryPulses: number;
    readonly thirdSemitones: readonly [number, number];
    readonly sixthSemitones: readonly [number, number];
    readonly diatonicStep: { readonly genericInterval: number; readonly semitones: readonly [number, number] };
  };
  readonly pairConditioning: {
    readonly primaryPlacementRole: VocalPlacementRole;
    readonly conditionedPlacementRole: VocalPlacementRole;
    readonly samePitchClassCostPerWeight: number;
    readonly spacing: { readonly thresholdSemitones: number; readonly costPerWeight: number };
    readonly harmonicSecondCostPerWeight: number;
    readonly parallelUnisonOrOctaveCost: number;
    readonly parallelFifthCost: number;
  };
}

const PRESET_IDS: readonly ArrangementPresetId[] = ["simple", "standard", "full"];
const METER_KEYS: readonly PlannerMeterKey[] = ["2/4", "4/4", "6/8"];
const KIND_NAMES: readonly PlannerCandidateKindName[] = ["CHORD_TONE", "LEAD_PARALLEL_NCT", "COLOUR_PARALLEL_NCT"];
const CANDIDATE_ORDINAL_ORDER = ["candidateKindOrdinal", "leadDistanceSemitones", "chordToneCanonicalOrdinal", "canonicalPitchTuple"] as const;

function invalid(path: string): never {
  throw new RangeError(`PHRASE_PLANNER_CONFIG_INVALID:${path}`);
}

type UnknownRecord = Readonly<Record<string, unknown>>;

function record(value: unknown, path: string, keys?: readonly string[]): UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid(path);
  const result = value as UnknownRecord;
  if (keys !== undefined) {
    const actual = Object.keys(result).sort();
    const expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) invalid(`${path}:keys`);
  }
  return result;
}

function field(parent: UnknownRecord, key: string, path: string): unknown {
  if (!Object.prototype.hasOwnProperty.call(parent, key)) invalid(`${path}.${key}:missing`);
  return parent[key];
}

function nonNegativeInteger(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) invalid(path);
  return value as number;
}

function positiveInteger(value: unknown, path: string): number {
  const result = nonNegativeInteger(value, path);
  if (result === 0) invalid(path);
  return result;
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") invalid(path);
  return value as boolean;
}

function integerArray(value: unknown, length: number, path: string): readonly number[] {
  if (!Array.isArray(value) || value.length !== length) invalid(`${path}:length`);
  return Object.freeze((value as readonly unknown[]).map((item, index) => nonNegativeInteger(item, `${path}[${index}]`)));
}

function integerPair(value: unknown, path: string): readonly [number, number] {
  const [low, high] = integerArray(value, 2, path);
  if (low > high) invalid(`${path}:order`);
  return Object.freeze([low, high]) as readonly [number, number];
}

function fractionText(value: unknown, path: string): Fraction {
  if (typeof value !== "string" || !/^\d+\/[1-9]\d*$/u.test(value)) invalid(path);
  const [numerator, denominator] = (value as string).split("/").map(Number);
  return fraction(numerator, denominator);
}

function literal<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (!allowed.includes(value as T)) invalid(path);
  return value as T;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Readonly<Record<string, unknown>>)) deepFreeze(child);
  }
  return value;
}

/**
 * Validates the shape of the planner-owned keys of a WAG v1.1 grammar config and returns the typed view.
 * Throws `RangeError("PHRASE_PLANNER_CONFIG_INVALID:<path>")` for any deviation. It does not verify the config
 * digest; `loadPhrasePlannerConfig` does.
 */
export function parsePhrasePlannerConfig(grammarConfig: unknown): PhrasePlannerConfig {
  const root = record(grammarConfig, "config");
  const planner = record(field(root, "phrasePlanner", "config"), "phrasePlanner");
  const nct = record(field(root, "generatedNct", "config"), "generatedNct");
  const pair = record(field(root, "pairConditioning", "config"), "pairConditioning");

  if (field(planner, "costDomain", "phrasePlanner") !== "non-negative-safe-integer") invalid("phrasePlanner.costDomain");
  const order = field(planner, "candidateOrdinalOrder", "phrasePlanner");
  if (!Array.isArray(order) || order.length !== CANDIDATE_ORDINAL_ORDER.length
    || order.some((item, index) => item !== CANDIDATE_ORDINAL_ORDER[index])) invalid("phrasePlanner.candidateOrdinalOrder");

  const step = record(field(planner, "stepLeadLeapSurcharge", "phrasePlanner"), "phrasePlanner.stepLeadLeapSurcharge", ["motion3To4", "motion5Plus"]);
  const distance = record(field(planner, "distanceCost", "phrasePlanner"), "phrasePlanner.distanceCost", ["from10To12SemitonesPerWeight", "over12SemitonesPerWeight"]);
  const range = record(field(planner, "rangeCost", "phrasePlanner"), "phrasePlanner.rangeCost", ["outsideComfortablePerWeight", "outsidePreferredInsideComfortablePerWeight"]);
  const duration = record(field(planner, "durationWeight", "phrasePlanner"), "phrasePlanner.durationWeight", ["belowOnePrimaryPulse", "atLeastOnePrimaryPulse", "atLeastTwoPrimaryPulses"]);
  const strength = record(field(planner, "metricStrengthWeight", "phrasePlanner"), "phrasePlanner.metricStrengthWeight", ["strong", "weak"]);
  const final = record(field(planner, "phraseFinal", "phrasePlanner"), "phrasePlanner.phraseFinal", ["notChordToneGenericThirdOrSixthCost", "approachMotion3To4Cost", "approachMotion5PlusCost"]);
  const entry = record(field(planner, "phraseEntry", "phrasePlanner"), "phrasePlanner.phraseEntry");
  if (field(entry, "costTable", "phrasePlanner.phraseEntry") !== "leapCostByMotionSemitones") invalid("phrasePlanner.phraseEntry.costTable");
  if (field(entry, "subjectToHardLeap", "phrasePlanner.phraseEntry") !== false) invalid("phrasePlanner.phraseEntry.subjectToHardLeap");
  const kindOrdinalRecord = record(field(planner, "candidateKindOrdinal", "phrasePlanner"), "phrasePlanner.candidateKindOrdinal", KIND_NAMES);
  const kindOrdinals = KIND_NAMES.map((name) => nonNegativeInteger(kindOrdinalRecord[name], `phrasePlanner.candidateKindOrdinal.${name}`));
  if (new Set(kindOrdinals).size !== kindOrdinals.length) invalid("phrasePlanner.candidateKindOrdinal:duplicate");
  const strongRecord = record(field(planner, "strongOnsetsByMeter", "phrasePlanner"), "phrasePlanner.strongOnsetsByMeter", METER_KEYS);
  const strongOnsetsByMeter = Object.fromEntries(METER_KEYS.map((meter) => {
    const onsets = strongRecord[meter];
    if (!Array.isArray(onsets)) invalid(`phrasePlanner.strongOnsetsByMeter.${meter}`);
    return [meter, Object.freeze((onsets as readonly unknown[]).map((item, index) => fractionText(item, `phrasePlanner.strongOnsetsByMeter.${meter}[${index}]`)))];
  })) as Record<PlannerMeterKey, readonly Fraction[]>;

  const lead = record(field(nct, "leadParallel", "generatedNct"), "generatedNct.leadParallel");
  const colour = record(field(nct, "colourParallel", "generatedNct"), "generatedNct.colourParallel");
  const enablement = record(field(nct, "presetEnablement", "generatedNct"), "generatedNct.presetEnablement", PRESET_IDS);
  const presetEnablement = Object.fromEntries(PRESET_IDS.map((presetId) => {
    const flags = record(enablement[presetId], `generatedNct.presetEnablement.${presetId}`, ["leadParallel", "colourParallel"]);
    return [presetId, {
      leadParallel: boolean(flags.leadParallel, `generatedNct.presetEnablement.${presetId}.leadParallel`),
      colourParallel: boolean(flags.colourParallel, `generatedNct.presetEnablement.${presetId}.colourParallel`),
    }];
  })) as Record<ArrangementPresetId, PresetNctEnablement>;
  const interval = record(field(nct, "intervalToLead", "generatedNct"), "generatedNct.intervalToLead");
  const diatonic = record(field(nct, "diatonicStep", "generatedNct"), "generatedNct.diatonicStep", ["genericInterval", "semitones"]);

  const spacing = record(field(pair, "spacing", "pairConditioning"), "pairConditioning.spacing", ["thresholdSemitones", "costPerWeight"]);
  const primaryRole = literal<VocalPlacementRole>(field(pair, "primaryPlacementRole", "pairConditioning"), ["upper", "lower"], "pairConditioning.primaryPlacementRole");
  const conditionedRole = literal<VocalPlacementRole>(field(pair, "conditionedPlacementRole", "pairConditioning"), ["upper", "lower"], "pairConditioning.conditionedPlacementRole");
  if (primaryRole === conditionedRole) invalid("pairConditioning.placementRoles:identical");

  return deepFreeze({
    verticalIntervalCostBySemitoneClass: integerArray(field(planner, "verticalIntervalCostBySemitoneClass", "phrasePlanner"), 12, "phrasePlanner.verticalIntervalCostBySemitoneClass"),
    leapCostByMotionSemitones: integerArray(field(planner, "leapCostByMotionSemitones", "phrasePlanner"), 13, "phrasePlanner.leapCostByMotionSemitones"),
    preferredLeapExcessCostPerSemitone: nonNegativeInteger(field(planner, "preferredLeapExcessCostPerSemitone", "phrasePlanner"), "phrasePlanner.preferredLeapExcessCostPerSemitone"),
    stepLeadLeapSurcharge: {
      motion3To4: nonNegativeInteger(step.motion3To4, "phrasePlanner.stepLeadLeapSurcharge.motion3To4"),
      motion5Plus: nonNegativeInteger(step.motion5Plus, "phrasePlanner.stepLeadLeapSurcharge.motion5Plus"),
    },
    obliqueMotionCost: nonNegativeInteger(field(planner, "obliqueMotionCost", "phrasePlanner"), "phrasePlanner.obliqueMotionCost"),
    parallelPerfectWithLeadCost: nonNegativeInteger(field(planner, "parallelPerfectWithLeadCost", "phrasePlanner"), "phrasePlanner.parallelPerfectWithLeadCost"),
    distanceCost: {
      from10To12SemitonesPerWeight: nonNegativeInteger(distance.from10To12SemitonesPerWeight, "phrasePlanner.distanceCost.from10To12SemitonesPerWeight"),
      over12SemitonesPerWeight: nonNegativeInteger(distance.over12SemitonesPerWeight, "phrasePlanner.distanceCost.over12SemitonesPerWeight"),
    },
    rangeCost: {
      outsideComfortablePerWeight: nonNegativeInteger(range.outsideComfortablePerWeight, "phrasePlanner.rangeCost.outsideComfortablePerWeight"),
      outsidePreferredInsideComfortablePerWeight: nonNegativeInteger(range.outsidePreferredInsideComfortablePerWeight, "phrasePlanner.rangeCost.outsidePreferredInsideComfortablePerWeight"),
    },
    sourceColorPolicyCostPerWeight: nonNegativeInteger(field(planner, "sourceColorPolicyCostPerWeight", "phrasePlanner"), "phrasePlanner.sourceColorPolicyCostPerWeight"),
    durationWeight: {
      belowOnePrimaryPulse: nonNegativeInteger(duration.belowOnePrimaryPulse, "phrasePlanner.durationWeight.belowOnePrimaryPulse"),
      atLeastOnePrimaryPulse: nonNegativeInteger(duration.atLeastOnePrimaryPulse, "phrasePlanner.durationWeight.atLeastOnePrimaryPulse"),
      atLeastTwoPrimaryPulses: nonNegativeInteger(duration.atLeastTwoPrimaryPulses, "phrasePlanner.durationWeight.atLeastTwoPrimaryPulses"),
    },
    metricStrengthWeight: {
      strong: nonNegativeInteger(strength.strong, "phrasePlanner.metricStrengthWeight.strong"),
      weak: nonNegativeInteger(strength.weak, "phrasePlanner.metricStrengthWeight.weak"),
    },
    strongOnsetsByMeter,
    phraseFinal: {
      notChordToneGenericThirdOrSixthCost: nonNegativeInteger(final.notChordToneGenericThirdOrSixthCost, "phrasePlanner.phraseFinal.notChordToneGenericThirdOrSixthCost"),
      approachMotion3To4Cost: nonNegativeInteger(final.approachMotion3To4Cost, "phrasePlanner.phraseFinal.approachMotion3To4Cost"),
      approachMotion5PlusCost: nonNegativeInteger(final.approachMotion5PlusCost, "phrasePlanner.phraseFinal.approachMotion5PlusCost"),
    },
    phraseEntry: {
      enabled: boolean(entry.enabled, "phrasePlanner.phraseEntry.enabled"),
      beyondTwelveSemitonesPerSemitone: nonNegativeInteger(entry.beyondTwelveSemitonesPerSemitone, "phrasePlanner.phraseEntry.beyondTwelveSemitonesPerSemitone"),
    },
    candidateKindOrdinal: Object.fromEntries(KIND_NAMES.map((name, index) => [name, kindOrdinals[index]])) as Record<PlannerCandidateKindName, number>,
    generatedNct: {
      leadParallelCost: nonNegativeInteger(lead.cost, "generatedNct.leadParallel.cost"),
      colourParallel: {
        costBase: nonNegativeInteger(colour.costBase, "generatedNct.colourParallel.costBase"),
        costPerWeight: nonNegativeInteger(colour.costPerWeight, "generatedNct.colourParallel.costPerWeight"),
      },
      presetEnablement,
      maxDurationPrimaryPulses: positiveInteger(field(nct, "maxDurationPrimaryPulses", "generatedNct"), "generatedNct.maxDurationPrimaryPulses"),
      thirdSemitones: integerPair(interval.thirdSemitones, "generatedNct.intervalToLead.thirdSemitones"),
      sixthSemitones: integerPair(interval.sixthSemitones, "generatedNct.intervalToLead.sixthSemitones"),
      diatonicStep: {
        genericInterval: positiveInteger(diatonic.genericInterval, "generatedNct.diatonicStep.genericInterval"),
        semitones: integerPair(diatonic.semitones, "generatedNct.diatonicStep.semitones"),
      },
    },
    pairConditioning: {
      primaryPlacementRole: primaryRole,
      conditionedPlacementRole: conditionedRole,
      samePitchClassCostPerWeight: nonNegativeInteger(field(pair, "samePitchClassCostPerWeight", "pairConditioning"), "pairConditioning.samePitchClassCostPerWeight"),
      spacing: {
        thresholdSemitones: nonNegativeInteger(spacing.thresholdSemitones, "pairConditioning.spacing.thresholdSemitones"),
        costPerWeight: nonNegativeInteger(spacing.costPerWeight, "pairConditioning.spacing.costPerWeight"),
      },
      harmonicSecondCostPerWeight: nonNegativeInteger(field(pair, "harmonicSecondCostPerWeight", "pairConditioning"), "pairConditioning.harmonicSecondCostPerWeight"),
      parallelUnisonOrOctaveCost: nonNegativeInteger(field(pair, "parallelUnisonOrOctaveCost", "pairConditioning"), "pairConditioning.parallelUnisonOrOctaveCost"),
      parallelFifthCost: nonNegativeInteger(field(pair, "parallelFifthCost", "pairConditioning"), "pairConditioning.parallelFifthCost"),
    },
  });
}

let cached: Promise<PhrasePlannerConfig> | undefined;

/**
 * Returns the planner view of the frozen WAG grammar config held by `loadFrozenWagAuthority()`, which fails with
 * `FROZEN_WAG_AUTHORITY_MISMATCH:grammar-config-digest` unless the config matches the pinned semantic digest.
 * The result is memoized; the config is immutable.
 */
export function loadPhrasePlannerConfig(): Promise<PhrasePlannerConfig> {
  cached ??= (async () => {
    const authority = await loadFrozenWagAuthority();
    return parsePhrasePlannerConfig(authority.grammarConfig);
  })().catch((error: unknown) => {
    cached = undefined;
    throw error;
  });
  return cached;
}
