/**
 * Independent invariant of the controlled generated NCT of WAG v1.1 (design §7.1, the 13-condition table).
 *
 * This module judges a finished `source = "planned-nct"` note from the persisted artifacts alone: the NCT
 * directive and NonChordTonePlan of the Anchor plan, the neighbouring notes of the same track, the Lead atom, the
 * effective chord timeline, the Source key and meter, the preset, and the Anchor locks. It deliberately does not
 * import the phrase planner, its configuration, or any generator helper, so a defect in the generator cannot
 * hide itself from the validator. The stable violation strings are the `reason` details of `GENERATED_ILLEGAL_NCT`.
 */
import type { ChordToneSpec } from "../domain/chord/model";
import type { ArrangementPresetId } from "../domain/config";
import { addFractions, compareFractions, equalFractions, fraction, subtractFractions, type Fraction } from "../domain/fraction";
import type { GeneratedVoiceEvent } from "../domain/generation/model";
import type { AnchorLock } from "../domain/locks";
import type { VocalPlacementRole } from "../domain/performer";
import type { ArrangementAnchorPlan, HarmonyAnchorDirective, NonChordTonePlan, PhraseAnchorPlan } from "../domain/plans";
import {
  pitchMidiNumber,
  type Alter,
  type KeySignature,
  type SpelledPitch,
  type SpelledPitchClass,
  type Step,
} from "../domain/pitch";
import type { EffectiveChordTimeline } from "../domain/harmony/chord-timeline";
import type { SourceLeadAtomization } from "../domain/source/atomization";
import type { SongSourceDocument } from "../domain/source/model";
import { comparePositions, type MusicalPosition, type MusicalRange } from "../domain/time";

export const GENERATED_NCT_VIOLATIONS = [
  "NCT_DIRECTIVE_MISMATCH",
  "NCT_PLAN_SHAPE",
  "NCT_VOCABULARY_DISABLED",
  "NCT_LEAD_CONDITION",
  "NCT_STRONG_ONSET",
  "NCT_TOO_LONG",
  "NCT_IS_SOURCE_CHORD_TONE",
  "NCT_LETTER_CLASH",
  "NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH",
  "NCT_NOT_STEP_APPROACHED",
  "NCT_NOT_STEP_LEFT",
  "NCT_KIND_DIRECTION_MISMATCH",
  "NCT_UNDER_CHORD_TONE_LOCK",
] as const;

export type GeneratedNctViolation = (typeof GENERATED_NCT_VIOLATIONS)[number];

type NoteEvent = Extract<GeneratedVoiceEvent, { readonly kind: "note" }>;

export interface GeneratedNctInvariantInput {
  readonly presetId: ArrangementPresetId;
  readonly source: Pick<SongSourceDocument, "defaultKey" | "sourceMeasures" | "performanceSequence" | "phraseRegions">;
  readonly effectiveChordTimeline: Pick<EffectiveChordTimeline, "spans">;
  readonly sourceLeadAtomization: Pick<SourceLeadAtomization, "atoms">;
  readonly anchorPlan: Pick<ArrangementAnchorPlan, "phraseAnchorPlans">;
  readonly anchorLocks: readonly AnchorLock[];
  readonly trackPlanId: string;
  /** Placement role of the track in the phrase of the event, from the Intent plan. */
  readonly role: VocalPlacementRole | undefined;
  readonly event: NoteEvent;
  /** The events of the same track directly before and after `event` in time. */
  readonly previous: GeneratedVoiceEvent | undefined;
  readonly next: GeneratedVoiceEvent | undefined;
}

const STEPS: readonly Step[] = ["C", "D", "E", "F", "G", "A", "B"];
const STEP_ORDINAL: Readonly<Record<Step, number>> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const NATURAL_SEMITONES: Readonly<Record<Step, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11] as const;
const NATURAL_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10] as const;
const ALTERS: readonly Alter[] = [-2, -1, 0, 1, 2];
/** Strong onsets inside a measure, in quarter notes (design §2.6.1). */
const STRONG_ONSETS: Readonly<Record<string, readonly Fraction[]>> = {
  "4/4": [fraction(0), fraction(2)],
  "2/4": [fraction(0)],
  "6/8": [fraction(0), fraction(3, 2)],
};

function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

function positionEqual(left: MusicalPosition, right: MusicalPosition): boolean {
  return comparePositions(left, right) === 0;
}

function rangeContains(outer: MusicalRange, inner: MusicalRange): boolean {
  return comparePositions(outer.start, inner.start) <= 0 && comparePositions(inner.end, outer.end) <= 0;
}

function rangeDuration(range: MusicalRange, input: GeneratedNctInvariantInput): Fraction {
  const absolute = (position: MusicalPosition): Fraction => {
    let value = fraction(0);
    for (let index = 0; index < position.performanceMeasureIndex; index += 1) {
      const measure = input.source.performanceSequence.occurrences[index];
      if (!measure) throw new RangeError("INPUT_INVALID_FRACTION");
      value = addFractions(value, measure.duration);
    }
    return addFractions(value, position.offset);
  };
  return subtractFractions(absolute(range.end), absolute(range.start));
}

function diatonicIndex(pitch: Pick<SpelledPitch, "step" | "octave">): number {
  return pitch.octave * 7 + STEP_ORDINAL[pitch.step];
}

/** The unique letter alteration that gives the key-scale degree its pitch class, or undefined. */
function keyAlter(key: KeySignature, step: Step): Alter | undefined {
  const scale = key.mode === "minor" ? NATURAL_MINOR_SCALE : MAJOR_SCALE;
  const tonic = mod(NATURAL_SEMITONES[key.tonic.step] + key.tonic.alter, 12);
  for (let degree = 0; degree < 7; degree += 1) {
    if (STEPS[(STEP_ORDINAL[key.tonic.step] + degree) % 7] !== step) continue;
    const pitchClass = mod(tonic + scale[degree], 12);
    return ALTERS.find((alter) => mod(NATURAL_SEMITONES[step] + alter, 12) === pitchClass);
  }
  return undefined;
}

function realizeTone(root: SpelledPitchClass, tone: ChordToneSpec): SpelledPitchClass | undefined {
  const degreeIndex = (tone.degree - 1) % 7;
  const targetStep = STEPS[(STEP_ORDINAL[root.step] + degreeIndex) % 7];
  const targetPc = mod(NATURAL_SEMITONES[root.step] + root.alter + MAJOR_SCALE[degreeIndex] + tone.alteration, 12);
  const alter = ALTERS.find((candidate) => mod(NATURAL_SEMITONES[targetStep] + candidate, 12) === targetPc);
  return alter === undefined ? undefined : { step: targetStep, alter };
}

function pitchClassNumber(pitch: SpelledPitchClass): number {
  return mod(NATURAL_SEMITONES[pitch.step] + pitch.alter, 12);
}

/** A diatonic step: a generic second spanning one or two semitones (design D15). */
function isDiatonicStep(left: SpelledPitch, right: SpelledPitch): boolean {
  const semitones = Math.abs(pitchMidiNumber(left) - pitchMidiNumber(right));
  return (semitones === 1 || semitones === 2) && Math.abs(diatonicIndex(left) - diatonicIndex(right)) === 1;
}

function directiveIsNct(directive: HarmonyAnchorDirective | undefined): directive is Extract<HarmonyAnchorDirective, { readonly kind: "planned-nct" }> {
  return directive?.kind === "planned-nct";
}

function samePhrase(input: GeneratedNctInvariantInput, left: MusicalRange, right: MusicalRange): boolean {
  const phrase = input.source.phraseRegions.find((candidate) => rangeContains(candidate.range, left));
  return phrase !== undefined && rangeContains(phrase.range, right);
}

/**
 * Every violated condition of the 13-condition table of design §7.1, in table order. An empty list means the note is
 * a legal generated NCT.
 */
export function generatedNctViolations(input: GeneratedNctInvariantInput): readonly GeneratedNctViolation[] {
  const violations = new Set<GeneratedNctViolation>();
  const { event, previous, next } = input;
  const span = input.effectiveChordTimeline.spans.find((candidate) => rangeContains(candidate.range, event.range));
  const atom = input.sourceLeadAtomization.atoms.find((candidate) => rangeContains(candidate.range, event.range));
  const phraseAnchor: PhraseAnchorPlan | undefined = input.anchorPlan.phraseAnchorPlans
    .find((candidate) => candidate.anchorDirectives.some((directive) => directive.id === event.originDirectiveId));
  const directive = phraseAnchor?.anchorDirectives.find((candidate) => candidate.id === event.originDirectiveId);
  const plan: NonChordTonePlan | undefined = directiveIsNct(directive)
    ? phraseAnchor?.nctPlans.find((candidate) => candidate.id === directive.nctPlanId)
    : undefined;

  // 1. NCT directive and plan agree with the event.
  if (!directiveIsNct(directive) || !plan
    || directive.trackPlanId !== input.trackPlanId
    || !positionEqual(directive.position, event.range.start)
    || span === undefined || directive.contextChordSpanId !== span.id
    || plan.trackPlanId !== input.trackPlanId
    || !positionEqual(plan.position, event.range.start)) violations.add("NCT_DIRECTIVE_MISMATCH");

  // 2. The plan is a passing or neighbour plan with a generated vocabulary.
  const shaped = plan !== undefined
    && (plan.kind === "passing" || plan.kind === "neighbor")
    && (plan.vocabulary === "lead-parallel" || plan.vocabulary === "colour-parallel")
    ? plan
    : undefined;
  if (!shaped) violations.add("NCT_PLAN_SHAPE");
  const vocabulary = shaped?.vocabulary;

  const chord = span?.parseResult.status === "ok" ? span.parseResult.chord : undefined;
  const chordTones = chord
    ? chord.tones.flatMap((tone) => {
      const realized = realizeTone(chord.root, tone);
      return realized ? [realized] : [];
    })
    : [];
  const chordPitchClasses = new Set(chordTones.map(pitchClassNumber));
  const chordSteps = new Set(chordTones.map((tone) => tone.step));
  const leadPitchClass = atom?.pitch ? mod(pitchMidiNumber(atom.pitch), 12) : undefined;
  const occurrence = input.source.performanceSequence.occurrences[event.range.start.performanceMeasureIndex];
  const measure = occurrence ? input.source.sourceMeasures.find((candidate) => candidate.id === occurrence.sourceMeasureId) : undefined;

  // 3. Colour-parallel NCT exists in the full preset only.
  if (vocabulary === "colour-parallel" && input.presetId !== "full") violations.add("NCT_VOCABULARY_DISABLED");

  // 4. Lead-parallel: the Lead is a Source non-chord tone. Colour-parallel: the Lead is a Source chord tone.
  if (vocabulary !== undefined) {
    const leadIsChordTone = leadPitchClass !== undefined && chordPitchClasses.has(leadPitchClass);
    if (leadPitchClass === undefined || !chord || (vocabulary === "lead-parallel" ? leadIsChordTone : !leadIsChordTone)) {
      violations.add("NCT_LEAD_CONDITION");
    }
  }

  // 5. Colour-parallel: the onset is not strong.
  if (vocabulary === "colour-parallel") {
    const strong = occurrence
      ? (STRONG_ONSETS[`${occurrence.time.numerator}/${occurrence.time.denominator}`] ?? []).some((onset) => equalFractions(onset, event.range.start.offset))
      : true;
    if (strong) violations.add("NCT_STRONG_ONSET");
  }

  // 6. At most one primary pulse long.
  {
    let pulse: Fraction | undefined;
    if (occurrence) {
      const groups = occurrence.time.beatGroups;
      if ((occurrence.time.numerator === 2 || occurrence.time.numerator === 4) && occurrence.time.denominator === 4
        && groups.length === occurrence.time.numerator && groups.every((group) => group === 1)) pulse = fraction(1);
      else if (occurrence.time.numerator === 6 && occurrence.time.denominator === 8
        && groups.length === 2 && groups[0] === 3 && groups[1] === 3) pulse = fraction(3, 2);
    }
    if (pulse === undefined || compareFractions(rangeDuration(event.range, input), pulse) > 0) violations.add("NCT_TOO_LONG");
  }

  // 7. Not a Source chord tone pitch class. 8. No letter shared with a Source chord tone.
  if (!chord || chordPitchClasses.has(pitchClassNumber(event.pitch))) violations.add("NCT_IS_SOURCE_CHORD_TONE");
  if (!chord || chordSteps.has(event.pitch.step)) violations.add("NCT_LETTER_CLASH");

  // 9. Key-diatonic simple generic 3rd or 6th of the Lead, on the placement side, exactly the planned pitch class.
  {
    let ok = false;
    if (shaped && atom?.pitch && input.role !== undefined) {
      const key = measure?.key ?? input.source.defaultKey;
      const lead = atom.pitch;
      const generic = Math.abs(diatonicIndex(event.pitch) - diatonicIndex(lead)) + 1;
      const semitones = Math.abs(pitchMidiNumber(event.pitch) - pitchMidiNumber(lead));
      const placed = input.role === "upper"
        ? pitchMidiNumber(event.pitch) > pitchMidiNumber(lead)
        : pitchMidiNumber(event.pitch) < pitchMidiNumber(lead);
      const intervalOk = (generic === 3 && (semitones === 3 || semitones === 4))
        || (generic === 6 && (semitones === 8 || semitones === 9));
      ok = placed && intervalOk
        && shaped.leadIntervalClass === generic
        && event.pitch.alter === keyAlter(key, event.pitch.step)
        && shaped.pitchClass.step === event.pitch.step && shaped.pitchClass.alter === event.pitch.alter;
    }
    if (!ok) violations.add("NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH");
  }

  // 10. Approached by a diatonic step from the planned chord-tone preparation note.
  const previousNote = previous?.kind === "note" ? previous : undefined;
  const nextNote = next?.kind === "note" ? next : undefined;
  if (!(plan && previousNote && positionEqual(previousNote.range.end, event.range.start)
    && samePhrase(input, event.range, previousNote.range)
    && previousNote.source === "anchor"
    && previousNote.originDirectiveId === plan.preparationDirectiveId
    && isDiatonicStep(previousNote.pitch, event.pitch))) violations.add("NCT_NOT_STEP_APPROACHED");

  // 11. Left by a diatonic step to the planned chord-tone resolution note, by the resolution deadline.
  const nextSpan = nextNote ? input.effectiveChordTimeline.spans.find((candidate) => rangeContains(candidate.range, nextNote.range)) : undefined;
  if (!(plan && nextNote && positionEqual(nextNote.range.start, event.range.end)
    && samePhrase(input, event.range, nextNote.range)
    && nextNote.source === "anchor"
    && nextNote.originDirectiveId === plan.resolutionDirectiveId
    && positionEqual(nextNote.range.start, plan.resolutionDeadline)
    && isDiatonicStep(event.pitch, nextNote.pitch)
    && nextSpan !== undefined && plan.targetChordSpanId === nextSpan.id)) violations.add("NCT_NOT_STEP_LEFT");

  // 12. The planned kind and direction follow from the three pitches.
  if (shaped && previousNote && nextNote) {
    const here = pitchMidiNumber(event.pitch);
    const before = pitchMidiNumber(previousNote.pitch);
    const after = pitchMidiNumber(nextNote.pitch);
    const kind = Math.sign(here - before) === Math.sign(after - here) ? "passing" : "neighbor";
    const direction = here > before ? "up" : "down";
    if (shaped.kind !== kind || shaped.direction !== direction) violations.add("NCT_KIND_DIRECTION_MISMATCH");
  }

  // 13. A generated NCT never replaces a tone demanded by an `anchor-chord-tone` lock.
  if (input.anchorLocks.some((lock) => lock.kind === "anchor-chord-tone"
    && lock.trackPlanId === input.trackPlanId && positionEqual(lock.position, event.range.start))) {
    violations.add("NCT_UNDER_CHORD_TONE_LOCK");
  }

  return GENERATED_NCT_VIOLATIONS.filter((violation) => violations.has(violation));
}
