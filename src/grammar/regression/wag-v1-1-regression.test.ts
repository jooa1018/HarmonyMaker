import { beforeAll, describe, expect, it } from "vitest";

import { poolRegression, runRegressionCorpus, type PooledRegression, type RegressionCaseResult } from "./harness";
import { REGRESSION_CONFIGS, REGRESSION_SONGS } from "./songs";

/**
 * WAG v1.1 acceptance test (design §10.3). The engine, preset `standard`, over 5 songs x 5 voicing configurations
 * must meet the acceptance assertions A1-A9 and reproduce the "standard v1.1" and "full v1.1" blocks of Appendix B.5
 * exactly. The golden numbers are the design's measurements and must never be adjusted to fit an implementation.
 */

interface NctCounts {
  readonly total: number;
  readonly leadParallel: number;
  readonly colour: number;
}

function nctCounts(cases: readonly RegressionCaseResult[]): NctCounts {
  let leadParallel = 0;
  let colour = 0;
  for (const result of cases) {
    for (const track of result.solverTracks) {
      for (const decision of track.decisions) {
        if (decision.candidateKind === "LEAD_PARALLEL_NCT") leadParallel += 1;
        if (decision.candidateKind === "COLOUR_PARALLEL_NCT") colour += 1;
      }
    }
  }
  return { total: leadParallel + colour, leadParallel, colour };
}

const caseNames = REGRESSION_SONGS.flatMap((song) => REGRESSION_CONFIGS.map((config) => `${song.name}/${config.id}`));

function expectEveryCaseValid(cases: readonly RegressionCaseResult[]): void {
  expect(cases.map((result) => `${result.song}/${result.config}`)).toEqual(caseNames);
  for (const result of cases) {
    expect(result.validation, `${result.song}/${result.config}`).toEqual({ valid: true, diagnosticCodes: [] });
    expect(result.rows.length).toBeGreaterThan(0);
    for (const trackId of result.trackIds) expect(result.lines[trackId]).toHaveLength(result.rows.length);
  }
}

const pick = (stats: PooledRegression["pooled"]) => ({
  beats: stats.beats, hollow: stats.hollow, thirdSixth: stats.thirdSixth, second: stats.second,
  finals: stats.finals, final36: stats.final36, finalSmooth: stats.finalSmooth,
});

describe("WAG v1.1 regression acceptance, preset standard (design §10.3)", () => {
  let cases: readonly RegressionCaseResult[] = [];
  let pooled: PooledRegression;

  beforeAll(async () => {
    cases = await runRegressionCorpus("standard");
    pooled = poolRegression(cases);
  }, 600_000);

  it("generates all 25 corpus cases with a valid assembly, and track:h2 is the Lower track of every two-track phrase", () => {
    expect(cases).toHaveLength(REGRESSION_SONGS.length * REGRESSION_CONFIGS.length);
    expectEveryCaseValid(cases);
    for (const result of cases.filter((candidate) => candidate.trackIds.length === 2)) {
      for (const roles of Object.values(result.rolesByPhrase)) {
        expect(roles["track:h1"], `${result.song}/${result.config}`).toBe("upper");
        expect(roles["track:h2"], `${result.song}/${result.config}`).toBe("lower");
      }
    }
  });

  it("A1/A2: second and seventh time shrinks and third/sixth time grows", () => {
    expect(pooled.pooled.second).toBeLessThanOrEqual(0.020 * pooled.pooled.beats);
    expect(pooled.pooled.thirdSixth).toBeGreaterThanOrEqual(0.760 * pooled.pooled.beats);
  });

  it("A3/A4/A5: leaps shrink and the harmony follows the Lead direction", () => {
    expect(pooled.pooled.stepLeadLeaps).toBeLessThanOrEqual(31);
    expect(pooled.pooled.leaps5).toBeLessThanOrEqual(71);
    expect(pooled.pooled.follows).toBeGreaterThanOrEqual(0.450 * pooled.pooled.moves);
  });

  it("A6/A7: the two harmonies stop doubling the Lead and stop moving in parallel perfect intervals", () => {
    expect(pooled.pair.doubled).toBeLessThanOrEqual(0.200 * pooled.pair.beats);
    expect(pooled.pair.parallel).toBeLessThanOrEqual(0.100 * pooled.pair.jointMoves);
  });

  it("A8: no other axis is worse than the v1.0.1 baseline beyond the adjusted ranges", () => {
    const all = pooled.pooled;
    expect(all.tritone).toBeLessThanOrEqual((28 / 1110) * all.beats);
    expect(all.maxLeap).toBeLessThanOrEqual(9);
    expect(all.held).toBeLessThanOrEqual((371 / 890) * all.moves);
    expect(all.motion * 890).toBeLessThanOrEqual(1681 * all.moves);
    expect(all.rests).toBeLessThanOrEqual(3);
    // Adjusted (D26): hollow is bounded per line kind; phrase-final is measured on the non-secondary lines.
    expect(pooled.nonSecondary.hollow).toBeLessThanOrEqual((154 / 792) * pooled.nonSecondary.beats);
    expect(all.hollow).toBeLessThanOrEqual((207.5 / 1110 + 0.020) * all.beats);
    expect(pooled.nonSecondary.final36).toBeGreaterThanOrEqual(49);
    expect(pooled.nonSecondary.finalSmooth).toBeGreaterThanOrEqual(30);
    // The comparison is made on the same decision grid as the baseline.
    expect(all.beats).toBe(1110);
    expect(all.moves).toBe(890);
  });

  it("A9: every generated NCT is legal (valid assembly, no NCT violation), and off-chord time stays bounded", () => {
    expectEveryCaseValid(cases);
    for (const result of cases) expect(result.validation.diagnosticCodes).not.toContain("GENERATED_ILLEGAL_NCT");
    expect(pooled.pooled.offChord).toBeLessThanOrEqual(0.200 * pooled.pooled.beats);
  });

  it("G: reproduces the pooled standard v1.1 raw values of Appendix B.5 exactly", () => {
    expect(pooled.pooled).toEqual({
      beats: 1110, thirdSixth: 876, second: 12.5, hollow: 218.5, tritone: 3, offChord: 135.5,
      moves: 890, leaps5: 53, maxLeap: 7, motion: 1651, follows: 463, held: 140, stepLeadLeaps: 23, rests: 3,
      finals: 70, final36: 60, finalSmooth: 64,
    });
    expect(pick(pooled.nonSecondary)).toEqual({ beats: 792, hollow: 96.5, thirdSixth: 694, second: 1.5, finals: 50, final36: 50, finalSmooth: 45 });
    expect(pick(pooled.secondary)).toEqual({ beats: 318, hollow: 122, thirdSixth: 182, second: 11, finals: 20, final36: 10, finalSmooth: 19 });
    expect(pooled.pair).toEqual({ beats: 316, doubled: 57, parallel: 8, jointMoves: 133 });
    expect(nctCounts(cases)).toEqual({ total: 148, leadParallel: 148, colour: 0 });
  });

  it("partitions every sounding line into exactly one of the two breakdown buckets", () => {
    for (const key of ["beats", "thirdSixth", "second", "hollow", "tritone", "moves", "leaps5", "finals"] as const) {
      expect(pooled.nonSecondary[key] + pooled.secondary[key]).toBe(pooled.pooled[key]);
    }
  });
});

describe("WAG v1.1 regression, preset full (design Appendix B.5, informational golden)", () => {
  let cases: readonly RegressionCaseResult[] = [];
  let pooled: PooledRegression;

  beforeAll(async () => {
    cases = await runRegressionCorpus("full");
    pooled = poolRegression(cases);
  }, 600_000);

  it("generates a valid assembly for all 25 corpus cases", () => {
    expectEveryCaseValid(cases);
  });

  it("G: reproduces the pooled full v1.1 raw values of Appendix B.5 exactly", () => {
    expect(pooled.pooled).toEqual({
      beats: 1110, thirdSixth: 904.5, second: 12, hollow: 190.5, tritone: 3, offChord: 164.5,
      moves: 890, leaps5: 53, maxLeap: 8, motion: 1704, follows: 489, held: 107, stepLeadLeaps: 23, rests: 3,
      finals: 70, final36: 60, finalSmooth: 64,
    });
    expect(pick(pooled.nonSecondary)).toEqual({ beats: 792, hollow: 74.5, thirdSixth: 716.5, second: 1, finals: 50, final36: 50, finalSmooth: 45 });
    expect(pick(pooled.secondary)).toEqual({ beats: 318, hollow: 116, thirdSixth: 188, second: 11, finals: 20, final36: 10, finalSmooth: 19 });
    expect(pooled.pair).toEqual({ beats: 316, doubled: 54, parallel: 8, jointMoves: 156 });
    expect(nctCounts(cases)).toEqual({ total: 180, leadParallel: 147, colour: 33 });
  });
});

describe("WAG v1.1 regression determinism (design §10.5)", () => {
  it("returns byte-identical results when the 25 standard cases are run twice", async () => {
    const [first, second] = [await runRegressionCorpus("standard"), await runRegressionCorpus("standard")];
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  }, 600_000);
});
