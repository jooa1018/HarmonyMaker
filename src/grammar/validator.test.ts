import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

import type { ArrangementCandidate, ArrangementGenerationResult, GeneratedVoiceEvent } from "../domain/generation/model";
import { fraction } from "../domain/fraction";
import type { AnchorLock } from "../domain/locks";
import type { ArrangementAnchorPlan, NonChordTonePlan } from "../domain/plans";
import { createWagFixtureInput, pitch } from "./fixtures";
import { planWagActivity, planWagAnchor, planWagIntent } from "./lifecycle";
import { assembleWagGeneration } from "./pipeline";
import { solveWagLocally } from "./solver";
import { validateWagAssembly, validateWagCandidate } from "./validator";

async function fixture() {
  const input = await createWagFixtureInput({
    fixtureId: "hm-segment-b-validator-corruption-matrix-v0",
    presetId: "standard",
    maxHarmonyTracks: 2,
    generatedRanges: [
      { low: pitch("D", 4), high: pitch("C", 6) },
      { low: pitch("C", 2), high: pitch("B", 3) },
    ],
  });
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw new Error("intent failed");
  const activity = await planWagActivity(input, intent.value);
  if (activity.status !== "complete") throw new Error("activity failed");
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  if (anchor.status !== "complete") throw new Error("anchor failed");
  const solver = await solveWagLocally(input, intent.value, activity.value, anchor.value);
  if (solver.status !== "complete") throw new Error("solver failed");
  const assembly = await assembleWagGeneration(input, intent.value, activity.value, anchor.value, solver.value);
  return { input, intent: intent.value, activity: activity.value, anchor: anchor.value, assembly };
}

function transformFirstNote(
  candidate: ArrangementCandidate,
  transform: (event: Extract<GeneratedVoiceEvent, { readonly kind: "note" }>) => GeneratedVoiceEvent,
): ArrangementCandidate {
  const entries = Object.entries(candidate.generatedEventsByTrack);
  let transformed = false;
  return {
    ...candidate,
    generatedEventsByTrack: Object.fromEntries(entries.map(([trackPlanId, events]) => [trackPlanId, events.map((event) => {
      if (!transformed && event.kind === "note") {
        transformed = true;
        return transform(event);
      }
      return event;
    })])),
  };
}

describe("independent WAG v1.1 Validator", () => {
  it("has no dependency on selector or generator admission/pair helpers", async () => {
    const source = await readFile(new URL("./validator.ts", import.meta.url), "utf8");
    expect(source).not.toContain("selectLocalHarmonyDecision");
    expect(source).not.toContain('from "./pipeline"');
    expect(source).not.toContain('from "./solver"');
    expect(source).not.toContain("validateGenerationResultState");
    // The NCT judgement is independent of the planner and its configuration (design §7.1).
    expect(source).not.toContain("phrase-planner");
    expect(source).not.toContain("phrase-planner-config");
  });

  it("accepts the unmodified canonical sibling set", async () => {
    const value = await fixture();
    const report = await validateWagAssembly(value.input, value.intent, value.activity, value.anchor, value.assembly.result);
    expect(report.valid).toBe(true);
    expect(report.diagnostics).toEqual([]);
  });

  it("rejects Source-tone illegality without consulting the selector", async () => {
    const value = await fixture();
    const marginal = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)!;
    const corrupt = transformFirstNote(marginal, (event) => ({ ...event, pitch: { ...event.pitch, step: "F", alter: 1 } }));
    const report = await validateWagCandidate(value.input, value.intent, value.activity, value.anchor, corrupt);
    expect(report.diagnostics.map((diagnostic) => diagnostic.code)).toContain("GENERATED_CHORD_ROLE_CONFLICT");
  });

  it("rejects hard-range and strict-placement corruption", async () => {
    const value = await fixture();
    const marginals = value.assembly.result.candidates.filter((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1);
    const outOfRange = transformFirstNote(marginals[0], (event) => ({ ...event, pitch: pitch("C", 8) }));
    const crossing = transformFirstNote(marginals[0], (event) => ({ ...event, pitch: pitch("C", 4) }));
    const [rangeReport, crossingReport] = await Promise.all([
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, outOfRange),
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, crossing),
    ]);
    expect(rangeReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("GENERATED_OUT_OF_RANGE");
    expect(crossingReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("GENERATED_VOICE_CROSSING");
  });

  it("rejects timing divergence from the canonical decision grid", async () => {
    const value = await fixture();
    const marginal = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)!;
    const corrupt = transformFirstNote(marginal, (event) => ({
      ...event,
      range: { ...event.range, end: { ...event.range.end, offset: fraction(1, 2) } },
    }));
    const report = await validateWagCandidate(value.input, value.intent, value.activity, value.anchor, corrupt);
    expect(report.diagnostics.map((diagnostic) => diagnostic.code)).toContain("CANDIDATE_PROJECTION_INVALID");
  });

  it("rejects deterministic event-ID, tie, and result-authority corruption", async () => {
    const value = await fixture();
    const marginal = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)!;
    const badEventId = transformFirstNote(marginal, (event) => ({ ...event, id: "gen:corrupt:1:0:0/1:0" }));
    const badTie = transformFirstNote(marginal, (event) => ({ ...event, tieStart: true }));
    const [idReport, tieReport] = await Promise.all([
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, badEventId),
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, badTie),
    ]);
    expect(idReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("CANDIDATE_PROJECTION_INVALID");
    expect(tieReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("INPUT_INVALID_TIE");

    const corruptResult: ArrangementGenerationResult = {
      ...value.assembly.result,
      versions: { ...value.assembly.result.versions, validatorVersion: "validator-corrupt" },
    };
    const resultReport = await validateWagAssembly(value.input, value.intent, value.activity, value.anchor, corruptResult);
    expect(resultReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("ALGORITHM_CONFIG_MISMATCH");

    const reordered: ArrangementGenerationResult = { ...value.assembly.result, candidates: [...value.assembly.result.candidates].reverse() };
    const orderReport = await validateWagAssembly(value.input, value.intent, value.activity, value.anchor, reordered);
    expect(orderReport.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "CANDIDATE_PROJECTION_INVALID", details: expect.objectContaining({ reason: "CANDIDATE_ORDER_MISMATCH" }) }),
    ]));
  });

  it("rejects hard-leap, invented-lyric, peer-anchor, and result-status corruption", async () => {
    const value = await fixture();
    const marginal = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)!;
    const trackId = Object.keys(marginal.generatedEventsByTrack)[0];
    const notes = marginal.generatedEventsByTrack[trackId].filter((event) => event.kind === "note");
    let noteIndex = 0;
    const hardLeap: ArrangementCandidate = {
      ...marginal,
      generatedEventsByTrack: {
        ...marginal.generatedEventsByTrack,
        [trackId]: marginal.generatedEventsByTrack[trackId].map((event) => {
          if (event.kind !== "note") return event;
          const current = noteIndex;
          noteIndex += 1;
          return current === 1 ? { ...event, pitch: { ...event.pitch, octave: event.pitch.octave + 1 } } : event;
        }),
      },
    };
    expect(notes.length).toBeGreaterThan(1);
    const inventedLyric = transformFirstNote(marginal, (event) => ({ ...event, lyricTokenIds: ["ly:invented"] }));
    const pair = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 2)!;
    const peerAnchor = pair.realizedAnchors.find((anchor) => anchor.trackPlanId !== trackId)!;
    const leakedAnchor: ArrangementCandidate = { ...marginal, realizedAnchors: [...marginal.realizedAnchors, peerAnchor] };
    const [leapReport, lyricReport, anchorReport] = await Promise.all([
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, hardLeap),
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, inventedLyric),
      validateWagCandidate(value.input, value.intent, value.activity, value.anchor, leakedAnchor),
    ]);
    expect(leapReport.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "GRAMMAR_BLOCKED", details: expect.objectContaining({ reason: "CONTINUOUS_HARD_LEAP" }) }),
    ]));
    expect(lyricReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("LYRIC_POLICY_VIOLATION");
    expect(anchorReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("WAG_V1_DROPOUT_PROJECTION_MISMATCH");

    const invalidStatus: ArrangementGenerationResult = { ...value.assembly.result, status: "partial" };
    const statusReport = await validateWagAssembly(value.input, value.intent, value.activity, value.anchor, invalidStatus);
    expect(statusReport.diagnostics.map((diagnostic) => diagnostic.code)).toContain("GENERATION_RESULT_STATE_INVALID");
  });

  it("rejects pair dropout mismatch", async () => {
    const value = await fixture();
    const pair = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 2)!;
    const corruptPair = transformFirstNote(pair, (event) => ({ ...event, pitch: { ...event.pitch, octave: event.pitch.octave + 1 } }));
    const result: ArrangementGenerationResult = {
      ...value.assembly.result,
      candidates: value.assembly.result.candidates.map((candidate) => candidate.id === pair.id ? corruptPair : candidate),
    };
    const report = await validateWagAssembly(value.input, value.intent, value.activity, value.anchor, result);
    expect(report.diagnostics.map((diagnostic) => diagnostic.code)).toContain("WAG_V1_DROPOUT_PROJECTION_MISMATCH");
  });

  it("rejects a full-stack-only repair when a stored marginal is corrupted", async () => {
    const value = await fixture();
    const marginal = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1)!;
    const corruptMarginal = transformFirstNote(marginal, (event) => ({ kind: "rest", id: event.id, range: event.range }));
    const result: ArrangementGenerationResult = {
      ...value.assembly.result,
      candidates: value.assembly.result.candidates.map((candidate) => candidate.id === marginal.id ? corruptMarginal : candidate),
    };
    const report = await validateWagAssembly(value.input, value.intent, value.activity, value.anchor, result);
    expect(report.valid).toBe(false);
    expect(report.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(expect.arrayContaining([
      "ACTIVITY_SPAN_INVALID",
      "WAG_V1_DROPOUT_PROJECTION_MISMATCH",
    ]));
  });
});

type NoteEvent = Extract<GeneratedVoiceEvent, { readonly kind: "note" }>;

function nctReasons(report: { readonly diagnostics: readonly { readonly code: string; readonly details?: Readonly<Record<string, unknown>> }[] }): readonly unknown[] {
  return report.diagnostics.filter((diagnostic) => diagnostic.code === "GENERATED_ILLEGAL_NCT").map((diagnostic) => diagnostic.details?.reason);
}

function withNctPlan(anchor: ArrangementAnchorPlan, change: Record<string, unknown>): ArrangementAnchorPlan {
  return { ...anchor, phraseAnchorPlans: anchor.phraseAnchorPlans.map((phrase) => ({ ...phrase, nctPlans: phrase.nctPlans.map((plan) => ({ ...plan, ...change }) as NonChordTonePlan) })) };
}

function mapEvents(candidate: ArrangementCandidate, transform: (event: GeneratedVoiceEvent, index: number, events: readonly GeneratedVoiceEvent[]) => GeneratedVoiceEvent): ArrangementCandidate {
  return {
    ...candidate,
    generatedEventsByTrack: Object.fromEntries(Object.entries(candidate.generatedEventsByTrack).map(([trackPlanId, events]) => [
      trackPlanId, events.map((event, index) => transform(event, index, events)),
    ])),
  };
}

describe("generated NCT validation (design §7.1)", () => {
  async function nctFixture() {
    const value = await fixture();
    const marginal = value.assembly.result.candidates.find((candidate) => Object.keys(candidate.generatedEventsByTrack).length === 1
      && Object.values(candidate.generatedEventsByTrack).flat().some((event) => event.kind === "note" && event.source === "planned-nct"))!;
    const events = Object.values(marginal.generatedEventsByTrack)[0];
    const index = events.findIndex((event) => event.kind === "note" && event.source === "planned-nct");
    return { value, marginal, events, index };
  }
  const validate = (value: Awaited<ReturnType<typeof fixture>>, candidate: ArrangementCandidate, anchor: ArrangementAnchorPlan = value.anchor, input = value.input) =>
    validateWagCandidate(input, value.intent, value.activity, anchor, candidate);

  it("accepts the generated NCT of the canonical candidates and reports no NCT reason", async () => {
    const { value, marginal } = await nctFixture();
    const report = await validate(value, marginal);
    expect(nctReasons(report)).toEqual([]);
    expect(value.anchor.phraseAnchorPlans[0].nctPlans).toHaveLength(1);
  });

  it("rejects a Source chord tone, a letter clash, and a non-key spelling at the NCT note", async () => {
    const { value, marginal, index } = await nctFixture();
    const at = (pitchValue: NoteEvent["pitch"]) => mapEvents(marginal, (event, eventIndex) => eventIndex === index ? { ...(event as NoteEvent), pitch: pitchValue } : event);
    expect(nctReasons(await validate(value, at({ step: "G", alter: 0, octave: 4 })))).toContain("NCT_IS_SOURCE_CHORD_TONE");
    expect(nctReasons(await validate(value, at({ step: "G", alter: 1, octave: 4 })))).toContain("NCT_LETTER_CLASH");
    expect(nctReasons(await validate(value, at({ step: "F", alter: 1, octave: 4 })))).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
  });

  it("rejects an NCT that is not approached or left by a diatonic step", async () => {
    const { value, marginal, index } = await nctFixture();
    const octave = (target: number) => mapEvents(marginal, (event, eventIndex) => eventIndex === target ? { ...(event as NoteEvent), pitch: { ...(event as NoteEvent).pitch, octave: (event as NoteEvent).pitch.octave + 1 } } : event);
    expect(nctReasons(await validate(value, octave(index - 1)))).toContain("NCT_NOT_STEP_APPROACHED");
    expect(nctReasons(await validate(value, octave(index + 1)))).toContain("NCT_NOT_STEP_LEFT");
  });

  it("rejects an NCT that lasts longer than one primary pulse", async () => {
    const { value, marginal, index } = await nctFixture();
    const stretched = mapEvents(marginal, (event, eventIndex) => eventIndex === index ? { ...event, range: { ...event.range, end: { performanceMeasureIndex: 0, offset: fraction(3) } } } : event);
    expect(nctReasons(await validate(value, stretched))).toContain("NCT_TOO_LONG");
  });

  it("rejects plan corruption: wrong shape, vocabulary, kind, direction, and directive linkage", async () => {
    const { value, marginal, events, index } = await nctFixture();
    expect(nctReasons(await validate(value, marginal, withNctPlan(value.anchor, { kind: "anticipation" })))).toContain("NCT_PLAN_SHAPE");
    const colour = nctReasons(await validate(value, marginal, withNctPlan(value.anchor, { vocabulary: "colour-parallel" })));
    expect(colour).toEqual(expect.arrayContaining(["NCT_VOCABULARY_DISABLED", "NCT_LEAD_CONDITION"]));
    expect(nctReasons(await validate(value, marginal, withNctPlan(value.anchor, { kind: "neighbor" })))).toContain("NCT_KIND_DIRECTION_MISMATCH");
    expect(nctReasons(await validate(value, marginal, withNctPlan(value.anchor, { direction: "down" })))).toContain("NCT_KIND_DIRECTION_MISMATCH");
    const chordToneDirective = (events.find((event) => event.kind === "note" && event.source === "anchor") as NoteEvent).originDirectiveId;
    const rerouted = mapEvents(marginal, (event, eventIndex) => eventIndex === index ? { ...(event as NoteEvent), originDirectiveId: chordToneDirective } : event);
    expect(nctReasons(await validate(value, rerouted))).toContain("NCT_DIRECTIVE_MISMATCH");
  });

  it("rejects a generated NCT under an anchor-chord-tone lock", async () => {
    const { value, marginal, events, index } = await nctFixture();
    const span = value.input.effectiveChordTimeline.spans[0];
    if (span.parseResult.status !== "ok") throw new Error("fixture chord is not ok");
    const lock: AnchorLock = {
      id: "lk:standard:validator:anchor:0", kind: "anchor-chord-tone", presetId: "standard", phraseId: value.input.source.phraseRegions[0].id,
      trackPlanId: Object.keys(marginal.generatedEventsByTrack)[0], position: events[index].range.start, chordSpanId: span.id, selectedTone: span.parseResult.chord.tones[0],
    };
    const locked = { ...value.input, locks: { intent: [], activity: [], anchor: [lock], solver: [] } };
    expect(nctReasons(await validate(value, marginal, value.anchor, locked))).toContain("NCT_UNDER_CHORD_TONE_LOCK");
  });

  it("rejects a colour-parallel plan on a strong onset in the full preset", async () => {
    const input = await createWagFixtureInput({
      presetId: "simple", maxHarmonyTracks: 1, generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }],
      leadNotes: [
        { onset: fraction(0), duration: fraction(1), pitch: pitch("C", 4), lyric: "la" },
        { onset: fraction(1), duration: fraction(1), pitch: pitch("E", 4), lyric: "la" },
        { onset: fraction(2), duration: fraction(1), pitch: pitch("D", 4), lyric: "la" },
        { onset: fraction(3), duration: fraction(1), pitch: pitch("E", 4), lyric: "la" },
      ],
    });
    const intent = await planWagIntent(input);
    if (intent.status !== "complete") throw new Error("intent failed");
    const activity = await planWagActivity(input, intent.value);
    if (activity.status !== "complete") throw new Error("activity failed");
    const anchor = await planWagAnchor(input, intent.value, activity.value);
    if (anchor.status !== "complete") throw new Error("anchor failed");
    const solver = await solveWagLocally(input, intent.value, activity.value, anchor.value);
    if (solver.status !== "complete") throw new Error("solver failed");
    const assembly = await assembleWagGeneration(input, intent.value, activity.value, anchor.value, solver.value);
    const candidate = assembly.result.candidates.find((item) => Object.values(item.generatedEventsByTrack).flat().some((event) => event.kind === "note" && event.source === "planned-nct"))!;
    expect(candidate).toBeDefined();
    const nct = Object.values(candidate.generatedEventsByTrack).flat().find((event) => event.kind === "note" && event.source === "planned-nct")!;
    expect(nct.range.start.offset).toEqual(fraction(2));
    const forged = { ...input, effectiveConfig: { ...input.effectiveConfig, presetId: "full" as const } };
    const report = await validateWagCandidate(forged, intent.value, activity.value, withNctPlan(anchor.value, { vocabulary: "colour-parallel" }), candidate);
    expect(nctReasons(report)).toContain("NCT_STRONG_ONSET");
  });

  it("rejects a planned-NCT directive that no planned-nct note realizes", async () => {
    const { value, marginal } = await nctFixture();
    const downgraded = mapEvents(marginal, (event) => event.kind === "note" && event.source === "planned-nct" ? { ...event, source: "anchor" as const } : event);
    const report = await validate(value, downgraded);
    expect(report.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH", details: expect.objectContaining({ reason: "NCT_DIRECTIVE_UNREALIZED" }) }),
    ]));
  });

  it("rejects every other automatic source with the stable non-anchor reason", async () => {
    const { value, marginal, index } = await nctFixture();
    const connection = mapEvents(marginal, (event, eventIndex) => eventIndex === index ? { ...(event as NoteEvent), source: "connection" as const } : event);
    expect(nctReasons(await validate(value, connection))).toContain("NON_ANCHOR_AUTOMATIC_SOURCE");
  });

  it("uses the wag1-phrase-v1 canonical path key", async () => {
    const { marginal } = await nctFixture();
    expect(marginal.canonicalPathKey.startsWith("wag1-phrase-v1|tx=2|")).toBe(true);
  });
});
