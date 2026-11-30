// Usage (from the repository root):
//   node <this-file> src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json
// Deterministically derives the WAG v1.1.0 frozen config from the v1.0.1 frozen config.
import { readFileSync, writeFileSync } from "node:fs";

const [, , fromPath, toPath] = process.argv;
const base = JSON.parse(readFileSync(fromPath, "utf8"));
const next = structuredClone(base);

// 1. Removed v1.0.1 local-selector authorities (replaced by phrasePlanner).
for (const key of ["candidateFamilies", "leadProximityOrdinals", "rangeBandOrdinals", "rankTupleLeadChordTone", "rankTupleLeadSourceNct"]) delete next[key];

// 2. Identity.
next.semanticVersion = "1.1.0";
next.grammarVersion = "grammar-v1.1.0";
next.registryGrammarVersion = "grammar-v1.1.0";
next.strategyId = "wag1.1-phrase-planned-lead-coupled-source-first-v1";
next.versions = {
  ...base.versions,
  activityPlannerVersion: "activity-planner-v3-reachability-r1",
  anchorPlannerVersion: "anchor-planner-v3-phrase-dp-r1",
  assemblerVersion: "assembler-v3-conditioned-pair-r1",
  grammarVersion: "grammar-v1.1.0",
  metricsVersion: "metrics-v3-lasi-nct-r1",
  plannerVersion: "planner-v3-wag1-1-r1",
  solverVersion: "solver-v3-phrase-dp-r1",
  validatorVersion: "validator-v3-lasi-nct-r1",
};

// 3. Candidate kinds.
next.candidateKinds = ["CHORD_TONE", "LEAD_PARALLEL_NCT", "COLOUR_PARALLEL_NCT", "REST"];
next.hardCandidateFilters = [
  "EFFECTIVE_CHORD_STATUS_OK",
  "EXACT_SOURCE_CHORD_TONE_OR_ELIGIBLE_GENERATED_NCT",
  "STRICT_PLACEMENT",
  "PERFORMER_HARD_RANGE",
  "CONTINUOUS_HARD_LEAP",
  "GENERATED_NCT_STEP_IN_STEP_OUT",
  "STAGE_LOCKS",
  "CANONICAL_SPELLING",
  "NO_DUPLICATE_SEMANTIC_CANDIDATE",
];

// 4. Phrase planner (D1-D3, D6).
next.phrasePlanner = {
  candidateKindOrdinal: { CHORD_TONE: 0, COLOUR_PARALLEL_NCT: 2, LEAD_PARALLEL_NCT: 1 },
  candidateOrdinalOrder: ["candidateKindOrdinal", "leadDistanceSemitones", "chordToneCanonicalOrdinal", "canonicalPitchTuple"],
  costDomain: "non-negative-safe-integer",
  distanceCost: { from10To12SemitonesPerWeight: 2, over12SemitonesPerWeight: 3 },
  durationWeight: { atLeastOnePrimaryPulse: 2, atLeastTwoPrimaryPulses: 3, belowOnePrimaryPulse: 1 },
  leapCostByMotionSemitones: [0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32, 38],
  metricStrengthWeight: { strong: 1, weak: 0 },
  obliqueMotionCost: 1,
  objective: "minimum-total-path-cost-then-lexicographically-smallest-candidate-ordinal-sequence",
  parallelPerfectWithLeadCost: 6,
  phraseEntry: { beyondTwelveSemitonesPerSemitone: 4, costTable: "leapCostByMotionSemitones", enabled: true, requires: "previous-phrase-last-decision-sounding-on-same-track-and-exactly-adjacent", subjectToHardLeap: false },
  phraseFinal: { approachMotion3To4Cost: 2, approachMotion5PlusCost: 6, notChordToneGenericThirdOrSixthCost: 4 },
  policyId: "wag1.1-phrase-dp-v1",
  preferredLeapExcessCostPerSemitone: 2,
  rangeCost: { outsideComfortablePerWeight: 3, outsidePreferredInsideComfortablePerWeight: 1 },
  runDefinition: "maximal-exactly-adjacent-independent-note-decisions-of-one-track-inside-one-phrase",
  sourceColorPolicyCostPerWeight: 4,
  stepLeadLeapSurcharge: { motion3To4: 2, motion5Plus: 5 },
  strongOnsetsByMeter: { "2/4": ["0/1"], "4/4": ["0/1", "2/1"], "6/8": ["0/1", "3/2"] },
  tieBreak: "backward-dp-smallest-successor-ordinal-then-smallest-start-ordinal",
  verticalIntervalCostBySemitoneClass: [7, 13, 9, 0, 0, 5, 5, 5, 0, 0, 9, 13],
};

// 5. Controlled generated NCT (D4, D5).
next.generatedNct = {
  adjacentGeneratedNctAllowed: false,
  colourParallel: { costBase: 2, costPerWeight: 1, requiresLeadSourceChordTone: true, requiresWeakOnset: true },
  departure: "diatonic-step-to-the-immediately-following-chord-tone-decision-of-the-same-run",
  approach: "diatonic-step-from-the-immediately-preceding-chord-tone-decision-of-the-same-run",
  diatonicStep: { genericInterval: 2, semitones: [1, 2] },
  excludedUnderAnchorChordToneLock: true,
  excludedWhenLetterEqualsAnySourceChordToneLetter: true,
  excludedWhenPitchClassIsSourceChordTone: true,
  firstOrLastDecisionOfRunAllowed: false,
  intervalToLead: { sixthSemitones: [8, 9], simpleIntervalOnly: true, thirdSemitones: [3, 4] },
  keySource: "source-measure-key-else-song-default-key",
  kindRule: "passing-when-approach-and-departure-share-direction-else-neighbor",
  leadParallel: { cost: 1, requiresLeadSourceNct: true },
  maxDurationPrimaryPulses: 1,
  minorKeyScale: "natural-minor",
  planRepresentation: "NonChordTonePlan(kind=passing|neighbor,vocabulary,pitchClass,leadIntervalClass)+planned-nct-directive",
  presetEnablement: {
    full: { colourParallel: true, leadParallel: true },
    simple: { colourParallel: false, leadParallel: true },
    standard: { colourParallel: false, leadParallel: true },
  },
  spelling: "letter-advance-from-lead-with-key-signature-alteration",
};

// 6. Pair conditioning (D7, closest-alternative form).
next.pairConditioning = {
  conditionedPlacementRole: "lower",
  conditioningScope: "per-phrase-where-both-tracks-have-roles",
  harmonicSecondCostPerWeight: 6,
  parallelFifthCost: 6,
  parallelUnisonOrOctaveCost: 14,
  policyId: "upper-primary-lower-conditioned-v1",
  primaryPlacementRole: "upper",
  samePitchClassCostPerWeight: 5,
  secondaryLineIsItsTracksOnlyLine: true,
  spacing: { costPerWeight: 3, thresholdSemitones: 19 },
};

// 7. Policies whose meaning changed.
next.activityPolicy = {
  ...base.activityPolicy,
  activityFeasibilityPreview: {
    downstreamAnchorOrSolverLockMayLegitimatelyChangeEligibility: true,
    executionOrder: "phrase-track-canonical-performance-order",
    materializesExactRestVersusIndependentNote: true,
    method: "forward-reachability-over-source-chord-tone-candidates",
    ordinaryPhraseBoundaryResetsState: true,
    persistsPitchOrTone: false,
    restWhenReachableSetEmpty: true,
    restClearsReachabilityAndMakesNextSoundingDecisionReentry: true,
    runsAfterActivityLocks: true,
    sameEffectiveInputParityRequiredAtAnchor: true,
    stateIsStageLocalAndNotPersisted: true,
  },
  policyId: "full-phrase-lead-coupled-reachability-v1",
};
next.canonicalPathKeyPolicy = { ...base.canonicalPathKeyPolicy, leadOnlyExactKey: "wag1-phrase-v1|tx=0", versionPrefix: "wag1-phrase-v1" };
next.featureFlags = {
  automaticGestureBranches: false,
  canonicalTriggeredHeldSyllableTransition: true,
  colourParallelNctFullPresetOnly: true,
  conditionedSecondVoice: true,
  controlledGeneratedNct: true,
  expressiveRerank: false,
  lasiProjectionValidation: true,
  learnedRuntimeSelection: false,
  phraseFinalRefinement: true,
  stableColorExtension: false,
  standaloneFirstPairSecond: true,
  unconstrainedJointTrioSearch: false,
  wholePhrasePlanning: true,
};
next.metricsPolicy = {
  ...base.metricsPolicy,
  plannedNctResolutionZeroDenominatorRequired: false,
  plannedNctResolutionDefinition: "resolved-plan-count-over-plan-count-of-candidate-tracks",
  sourceChordRespectDefinition: "chord-tone-anchor-notes-only-generated-nct-notes-excluded",
};
next.pairPolicy = { ...base.pairPolicy, conditionedSecondVoice: "pairConditioning", policyId: "upper-primary-conditioned-pair-v1" };
next.roleMappingPreviewKey = [
  "blockingDecisionCount",
  "localRestDurationBp",
  "hardOnlyRangeDurationBp",
  "preferredMissDurationBp",
  "standalonePlanCostSum",
  "roleChangeCount",
  "canonicalTrackRoleTuple",
];
next.solverLimitsPolicy = {
  ...base.solverLimitsPolicy,
  candidateEnumeration: "all-exact-ParsedChord-tones-times-all-hard-range-octaves-plus-eligible-generated-nct-before-hard-filters",
  legacyBudgetDiagnosticsMustNotBeEmittedByAutomaticWagV1Path: ["GEN_ANCHOR_LIMIT_EXCEEDED", "GEN_SEARCH_BUDGET_EXHAUSTED"],
  policyId: "exhaustive-phrase-dp-v1",
};
next.stageOwnership = {
  ...base.stageOwnership,
  anchor: { generatedNctPlanCount: "d4-d5-eligible-only", owns: ["selected-source-chord-tone-or-generated-nct-per-independent-decision"], readsLocks: ["AnchorLock"] },
  solver: { mayRetoneAnchor: false, owns: ["exact-spelled-pitch-and-octave-materialization"], readsLocks: ["SolverLock"], wholePhraseOptimization: true },
};

function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortDeep(value[key])]));
  return value;
}
writeFileSync(toPath, `${JSON.stringify(sortDeep(next), null, 2)}\n`);
