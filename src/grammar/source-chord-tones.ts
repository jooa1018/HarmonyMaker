import type { ChordToneSpec } from "../domain/chord/model";
import type { SpelledPitchClass, Step } from "../domain/pitch";

/**
 * Frozen Source chord-tone realization (WAG spelling policy) shared by the phrase planner and the lifecycle
 * stages. Source chord tones are exact: the spelling is derived from the chord root and the tone degree, never
 * replaced enharmonically, and a tone whose spelling needs more than a double accidental is excluded.
 */

const STEPS: readonly Step[] = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_SEMITONE: Readonly<Record<Step, number>> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};
const MAJOR_SCALE_OFFSET = [0, 2, 4, 5, 7, 9, 11] as const;
const TONE_ROLE_ORDINAL = { root: 0, third: 1, fifth: 2, seventh: 3, color: 4, suspension: 5 } as const;
const TONE_ORIGIN_ORDINAL = { root: 0, quality: 1, extension: 2, addition: 3, alteration: 4, suspension: 5 } as const;

function mod12(value: number): number {
  return ((value % 12) + 12) % 12;
}

export function realizeSourceChordTone(
  root: SpelledPitchClass,
  tone: ChordToneSpec,
): SpelledPitchClass | undefined {
  const degreeClassIndex = (tone.degree - 1) % 7;
  const targetStep = STEPS[(STEPS.indexOf(root.step) + degreeClassIndex) % 7];
  const rootPc = mod12(NATURAL_SEMITONE[root.step] + root.alter);
  const targetPc = mod12(rootPc + MAJOR_SCALE_OFFSET[degreeClassIndex] + tone.alteration);
  const targetAlter = ([-2, -1, 0, 1, 2] as const).find(
    (alter) => mod12(NATURAL_SEMITONE[targetStep] + alter) === targetPc,
  );
  return targetAlter === undefined ? undefined : { step: targetStep, alter: targetAlter };
}

function compareTone(left: ChordToneSpec, right: ChordToneSpec): number {
  return left.degree - right.degree
    || left.alteration - right.alteration
    || TONE_ROLE_ORDINAL[left.role] - TONE_ROLE_ORDINAL[right.role]
    || TONE_ORIGIN_ORDINAL[left.origin] - TONE_ORIGIN_ORDINAL[right.origin];
}

function toneKey(tone: ChordToneSpec): string {
  return `${tone.degree}:${tone.alteration}:${TONE_ROLE_ORDINAL[tone.role]}:${TONE_ORIGIN_ORDINAL[tone.origin]}`;
}

/** Source chord tones in canonical order (degree, alteration, role ordinal, origin ordinal), without duplicates. */
export function canonicalChordTones(tones: readonly ChordToneSpec[]): readonly ChordToneSpec[] {
  return [...tones].sort(compareTone).filter(
    (tone, index, sorted) => index === 0 || toneKey(tone) !== toneKey(sorted[index - 1]),
  );
}
