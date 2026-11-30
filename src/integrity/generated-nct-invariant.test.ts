import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";

import { fraction } from "../domain/fraction";
import type { GeneratedVoiceEvent } from "../domain/generation/model";
import type { AnchorLock } from "../domain/locks";
import type { ArrangementAnchorPlan, ArrangementIntentPlan, NonChordTonePlan } from "../domain/plans";
import { createWagFixtureInput, pitch } from "../grammar/fixtures";
import type { WagLifecycleInput } from "../grammar/lifecycle";
import { planWagActivity, planWagAnchor, planWagIntent } from "../grammar/lifecycle";
import { assembleWagGeneration } from "../grammar/pipeline";
import { solveWagLocally } from "../grammar/solver";
import {
  GENERATED_NCT_VIOLATIONS,
  generatedNctViolations,
  type GeneratedNctInvariantInput,
  type GeneratedNctViolation,
} from "./generated-nct-invariant";

type NoteEvent = Extract<GeneratedVoiceEvent, { readonly kind: "note" }>;
type ShapedPlan = Extract<NonChordTonePlan, { readonly kind: "passing" | "neighbor" }>;

interface Base {
  readonly input: WagLifecycleInput;
  readonly intent: ArrangementIntentPlan;
  readonly anchor: ArrangementAnchorPlan;
  readonly events: readonly GeneratedVoiceEvent[];
  readonly nctIndex: number;
}

/** Standard preset, upper D4-C6, lead C4 D4 E4 G4 over C: the upper line is E4 F4* G4 C5 with a lead-parallel NCT at beat 2. */
async function base(): Promise<Base> {
  const input = await createWagFixtureInput({ presetId: "standard", maxHarmonyTracks: 1, generatedRanges: [{ low: pitch("D", 4), high: pitch("C", 6) }] });
  const intent = await planWagIntent(input);
  if (intent.status !== "complete") throw new Error("intent failed");
  const activity = await planWagActivity(input, intent.value);
  if (activity.status !== "complete") throw new Error("activity failed");
  const anchor = await planWagAnchor(input, intent.value, activity.value);
  if (anchor.status !== "complete") throw new Error("anchor failed");
  const solved = await solveWagLocally(input, intent.value, activity.value, anchor.value);
  if (solved.status !== "complete") throw new Error("solver failed");
  const assembly = await assembleWagGeneration(input, intent.value, activity.value, anchor.value, solved.value);
  const candidate = assembly.result.candidates.find((item) => Object.keys(item.generatedEventsByTrack).length === 1);
  if (!candidate) throw new Error("no marginal candidate");
  const events = [...candidate.generatedEventsByTrack["track:h1"]].sort((left, right) => left.range.start.offset.n * right.range.start.offset.d - right.range.start.offset.n * left.range.start.offset.d);
  const nctIndex = events.findIndex((event) => event.kind === "note" && event.source === "planned-nct");
  if (nctIndex < 0) throw new Error("fixture has no generated NCT");
  return { input, intent: intent.value, anchor: anchor.value, events, nctIndex };
}

let fixture: Base;
beforeAll(async () => { fixture = await base(); });

function plan(anchor: ArrangementAnchorPlan): ShapedPlan {
  return anchor.phraseAnchorPlans[0].nctPlans[0] as ShapedPlan;
}

function withPlan(anchor: ArrangementAnchorPlan, change: Partial<ShapedPlan> | Record<string, unknown>): ArrangementAnchorPlan {
  return {
    ...anchor,
    phraseAnchorPlans: anchor.phraseAnchorPlans.map((phrase) => ({
      ...phrase,
      nctPlans: phrase.nctPlans.map((item) => ({ ...item, ...change }) as NonChordTonePlan),
    })),
  };
}

function check(
  change: {
    readonly event?: Partial<NoteEvent>;
    readonly previous?: Partial<NoteEvent>;
    readonly next?: Partial<NoteEvent>;
    readonly anchor?: ArrangementAnchorPlan;
    readonly presetId?: GeneratedNctInvariantInput["presetId"];
    readonly locks?: readonly AnchorLock[];
    readonly role?: GeneratedNctInvariantInput["role"];
    readonly dropPrevious?: boolean;
    readonly dropNext?: boolean;
  } = {},
): readonly GeneratedNctViolation[] {
  const events = fixture.events;
  const event = { ...(events[fixture.nctIndex] as NoteEvent), ...change.event } as NoteEvent;
  const previous = change.dropPrevious ? undefined : { ...(events[fixture.nctIndex - 1] as NoteEvent), ...change.previous } as NoteEvent;
  const next = change.dropNext ? undefined : { ...(events[fixture.nctIndex + 1] as NoteEvent), ...change.next } as NoteEvent;
  return generatedNctViolations({
    presetId: change.presetId ?? "standard",
    source: fixture.input.source,
    effectiveChordTimeline: fixture.input.effectiveChordTimeline,
    sourceLeadAtomization: fixture.input.sourceLeadAtomization,
    anchorPlan: change.anchor ?? fixture.anchor,
    anchorLocks: change.locks ?? [],
    trackPlanId: "track:h1",
    role: "role" in change ? change.role : "upper",
    event,
    previous,
    next,
  });
}

describe("generated NCT invariant (design §7.1: the 13 conditions)", () => {
  it("accepts the legal lead-parallel NCT of the standard fixture", () => {
    const events = fixture.events;
    expect(events[fixture.nctIndex]).toMatchObject({ kind: "note", source: "planned-nct", pitch: pitch("F", 4) });
    expect(check()).toEqual([]);
    expect(GENERATED_NCT_VIOLATIONS).toHaveLength(13);
  });

  it("1 NCT_DIRECTIVE_MISMATCH: the event is not the position of its planned-nct directive and plan", () => {
    const chordToneDirective = (fixture.events[0] as NoteEvent).originDirectiveId;
    expect(check({ event: { originDirectiveId: chordToneDirective } })).toContain("NCT_DIRECTIVE_MISMATCH");
    expect(check({ event: { originDirectiveId: "ad:missing" } })).toContain("NCT_DIRECTIVE_MISMATCH");
    expect(check({ anchor: withPlan(fixture.anchor, { trackPlanId: "track:h2" }) })).toContain("NCT_DIRECTIVE_MISMATCH");
  });

  it("2 NCT_PLAN_SHAPE: the plan is not a passing/neighbour plan with a generated vocabulary", () => {
    expect(check({ anchor: withPlan(fixture.anchor, { kind: "anticipation" }) })).toContain("NCT_PLAN_SHAPE");
    expect(check({ anchor: withPlan(fixture.anchor, { vocabulary: undefined }) })).toContain("NCT_PLAN_SHAPE");
  });

  it("3 NCT_VOCABULARY_DISABLED and 4 NCT_LEAD_CONDITION: a colour-parallel plan over a Source non-chord Lead outside the full preset", () => {
    const colour = withPlan(fixture.anchor, { vocabulary: "colour-parallel" });
    expect(check({ anchor: colour })).toEqual(expect.arrayContaining(["NCT_VOCABULARY_DISABLED", "NCT_LEAD_CONDITION"]));
    expect(check({ anchor: colour, presetId: "full" })).not.toContain("NCT_VOCABULARY_DISABLED");
    expect(check({ anchor: colour, presetId: "full" })).toContain("NCT_LEAD_CONDITION");
  });

  it("5 NCT_STRONG_ONSET: a colour-parallel NCT on a strong onset", () => {
    const strongRange = { start: { performanceMeasureIndex: 0, offset: fraction(2) }, end: { performanceMeasureIndex: 0, offset: fraction(3) } };
    const colour = withPlan(fixture.anchor, { vocabulary: "colour-parallel", position: strongRange.start });
    expect(check({ anchor: colour, presetId: "full", event: { range: strongRange } })).toContain("NCT_STRONG_ONSET");
    expect(check({ anchor: colour, presetId: "full" })).not.toContain("NCT_STRONG_ONSET");
  });

  it("6 NCT_TOO_LONG: the NCT lasts longer than one primary pulse", () => {
    const longRange = { start: fixture.events[fixture.nctIndex].range.start, end: { performanceMeasureIndex: 0, offset: fraction(3) } };
    expect(check({ event: { range: longRange } })).toContain("NCT_TOO_LONG");
  });

  it("7 NCT_IS_SOURCE_CHORD_TONE: the pitch class is a Source chord tone", () => {
    expect(check({ event: { pitch: pitch("G", 4) } })).toContain("NCT_IS_SOURCE_CHORD_TONE");
  });

  it("8 NCT_LETTER_CLASH: the letter equals a letter of a Source chord tone", () => {
    expect(check({ event: { pitch: pitch("G", 4, 1) } })).toContain("NCT_LETTER_CLASH");
    expect(check({ event: { pitch: pitch("E", 4, -1) } })).toContain("NCT_LETTER_CLASH");
  });

  it("9 NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH: spelling, interval, side, simple interval and planned pitch class", () => {
    expect(check({ event: { pitch: pitch("F", 4, 1) } })).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
    // A compound sixth (F5 over D4 is a 10th) and a pitch on the wrong side of the Lead.
    expect(check({ event: { pitch: pitch("F", 5) } })).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
    expect(check({ event: { pitch: pitch("B", 3) } })).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
    expect(check({ role: "lower" })).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
    // The plan owns the pitch class and the interval class.
    expect(check({ anchor: withPlan(fixture.anchor, { pitchClass: { step: "B", alter: 0 } }) })).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
    expect(check({ anchor: withPlan(fixture.anchor, { leadIntervalClass: 6 }) })).toContain("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
  });

  it("10 NCT_NOT_STEP_APPROACHED: the previous note is missing, not adjacent, not the preparation directive, or not a step away", () => {
    expect(check({ dropPrevious: true })).toContain("NCT_NOT_STEP_APPROACHED");
    expect(check({ previous: { pitch: pitch("C", 5) } })).toContain("NCT_NOT_STEP_APPROACHED");
    expect(check({ previous: { source: "planned-nct" } })).toContain("NCT_NOT_STEP_APPROACHED");
    expect(check({ previous: { originDirectiveId: "ad:other" } })).toContain("NCT_NOT_STEP_APPROACHED");
    expect(check({ previous: { range: { start: { performanceMeasureIndex: 0, offset: fraction(0) }, end: { performanceMeasureIndex: 0, offset: fraction(1, 2) } } } })).toContain("NCT_NOT_STEP_APPROACHED");
  });

  it("11 NCT_NOT_STEP_LEFT: the next note is missing, late, not the resolution directive, or not a step away", () => {
    expect(check({ dropNext: true })).toContain("NCT_NOT_STEP_LEFT");
    expect(check({ next: { pitch: pitch("G", 5) } })).toContain("NCT_NOT_STEP_LEFT");
    expect(check({ next: { source: "user-edit" } })).toContain("NCT_NOT_STEP_LEFT");
    expect(check({ next: { originDirectiveId: "ad:other" } })).toContain("NCT_NOT_STEP_LEFT");
    expect(check({ anchor: withPlan(fixture.anchor, { targetChordSpanId: "pcs:other" }) })).toContain("NCT_NOT_STEP_LEFT");
    expect(check({ anchor: withPlan(fixture.anchor, { resolutionDeadline: { performanceMeasureIndex: 0, offset: fraction(5, 2) } }) })).toContain("NCT_NOT_STEP_LEFT");
  });

  it("12 NCT_KIND_DIRECTION_MISMATCH: the planned kind/direction disagree with the three pitches", () => {
    expect(plan(fixture.anchor)).toMatchObject({ kind: "passing", direction: "up" });
    expect(check({ anchor: withPlan(fixture.anchor, { kind: "neighbor" }) })).toContain("NCT_KIND_DIRECTION_MISMATCH");
    expect(check({ anchor: withPlan(fixture.anchor, { direction: "down" }) })).toContain("NCT_KIND_DIRECTION_MISMATCH");
  });

  it("13 NCT_UNDER_CHORD_TONE_LOCK: an anchor-chord-tone lock sits on the NCT position", () => {
    const span = fixture.input.effectiveChordTimeline.spans[0];
    if (span.parseResult.status !== "ok") throw new Error("fixture chord is not ok");
    const lock: AnchorLock = {
      id: "lk:standard:nct:0", kind: "anchor-chord-tone", presetId: "standard", phraseId: fixture.input.source.phraseRegions[0].id,
      trackPlanId: "track:h1", position: fixture.events[fixture.nctIndex].range.start, chordSpanId: span.id, selectedTone: span.parseResult.chord.tones[0],
    };
    expect(check({ locks: [lock] })).toContain("NCT_UNDER_CHORD_TONE_LOCK");
    expect(check({ locks: [{ ...lock, trackPlanId: "track:h2" }] })).not.toContain("NCT_UNDER_CHORD_TONE_LOCK");
  });

  it("reports violations in table order, without duplicates", () => {
    const reasons = check({ event: { pitch: pitch("G", 4, 1) }, dropNext: true, dropPrevious: true });
    expect(reasons).toEqual(GENERATED_NCT_VIOLATIONS.filter((reason) => reasons.includes(reason)));
    expect(new Set(reasons).size).toBe(reasons.length);
  });

  it("does not import the phrase planner, its configuration, or the generator stages", async () => {
    const source = await readFile(new URL("./generated-nct-invariant.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/from "\.\.\/grammar\/(phrase-planner|phrase-planner-config|lifecycle|solver|pipeline|validator)"/u);
    expect(source).not.toMatch(/from "\.\.\/grammar\/source-chord-tones"/u);
  });
});
