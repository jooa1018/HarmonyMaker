import type { Alter, KeyMode, Step } from "../../domain/pitch";

/**
 * WAG regression corpus (design: docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md, Appendix B.1/B.2).
 *
 * "ode-G" is the Beethoven "Ode to Joy" theme (public domain); the other four songs were written for this
 * evaluation. Measure strings are 4/4 with space separated tokens `Pitch[:duration]` (default one beat, `r` is a
 * rest, a trailing `~` starts a tie). Chord strings hold one `"C"` or `"C@0 G/B@2"` entry per measure (onset beat
 * after `@`); an empty string carries the previous chord.
 */
export interface RegressionSong {
  readonly name: string;
  readonly key: { readonly step: Step; readonly alter: Alter; readonly mode: KeyMode };
  readonly measures: readonly string[];
  readonly chords: readonly string[];
  /** `[startMeasure, endMeasureExclusive]` in performance measures. */
  readonly phrases: readonly (readonly [number, number])[];
  /** Optional meter per measure (default 4/4 for every measure); a measure's tokens must fill exactly its meter. */
  readonly meters?: readonly RegressionMeter[];
}

export type RegressionMeter = "4/4" | "2/4" | "6/8";

export const REGRESSION_SONGS: readonly RegressionSong[] = [
  {
    name: "ode-G", key: { step: "G", alter: 0, mode: "major" },
    measures: ["B4 B4 C5 D5", "D5 C5 B4 A4", "G4 G4 A4 B4", "B4:3/2 A4:1/2 A4:2",
      "B4 B4 C5 D5", "D5 C5 B4 A4", "G4 G4 A4 B4", "A4:3/2 G4:1/2 G4:2"],
    chords: ["G", "D", "G", "G@0 D@2", "G", "D", "G", "D@0 G@2"], phrases: [[0, 4], [4, 8]],
  },
  {
    name: "modern-G", key: { step: "G", alter: 0, mode: "major" },
    measures: ["B4:1/2 B4:1/2 B4 A4:1/2 G4:1/2 A4", "A4:3/2 A4:1/2 B4 A4", "G4:1/2 G4:1/2 G4 E4:1/2 G4:1/2 B4", "A4:2 G4 E4",
      "D5:1/2 D5:1/2 D5 C5:1/2 B4:1/2 A4", "C5:3/2 B4:1/2 A4 G4", "A4:2 A4 B4", "G4:4"],
    chords: ["G", "D/F#", "Em7", "Cadd9", "G/B", "Am7", "Dsus4@0 D@2", "G"], phrases: [[0, 4], [4, 8]],
  },
  {
    name: "stepwise-C", key: { step: "C", alter: 0, mode: "major" },
    measures: ["E4 F4 G4 A4", "G4 F4 E4 D4", "C4 D4 E4 F4", "G4:2 E4:2", "A4 G4 F4 E4", "D4 E4 F4 D4", "E4:2 D4:2", "C4:4"],
    chords: ["C", "C", "F", "C", "F", "G", "C@0 G@2", "C"], phrases: [[0, 4], [4, 8]],
  },
  {
    name: "leaps-D", key: { step: "D", alter: 0, mode: "major" },
    measures: ["D4 F#4 A4 D5", "B4 A4 F#4 A4", "G4 B4 D5 B4", "A4:2 E4:2", "F#4 A4 D5 F#5", "E5 D5 B4 G4", "A4 F#4 E4:2", "D4:4"],
    chords: ["D", "Bm", "G", "A", "D", "G", "A7", "D"], phrases: [[0, 4], [4, 8]],
  },
  {
    name: "ballad-Eb", key: { step: "E", alter: -1, mode: "major" },
    measures: ["G4:3/2 Ab4:1/2 Bb4:2", "C5 Bb4 Ab4 G4", "F4:3/2 G4:1/2 Ab4 Bb4", "G4:3 r",
      "Bb4:3/2 C5:1/2 Eb5:2", "D5 C5 Bb4 Ab4", "G4 F4 Eb4 F4", "Eb4:4"],
    chords: ["Eb", "Abmaj7", "Bbsus4@0 Bb@2", "Eb", "Eb/G", "Ab", "Bb7sus4@0 Bb7@2", "Eb"], phrases: [[0, 4], [4, 8]],
  },
];

export interface RegressionVoicing {
  readonly low: string;
  readonly high: string;
  readonly comfortable: { readonly low: string; readonly high: string };
}

export interface RegressionConfig {
  readonly id: string;
  /** `track:h1` is `ranges[0]`, `track:h2` is `ranges[1]`. No preferredTessitura. */
  readonly ranges: readonly RegressionVoicing[];
}

const ALTO: RegressionVoicing = { low: "F3", high: "D5", comfortable: { low: "A3", high: "C5" } };
const TENOR: RegressionVoicing = { low: "C3", high: "A4", comfortable: { low: "D3", high: "G4" } };
const SOPRANO: RegressionVoicing = { low: "C4", high: "G5", comfortable: { low: "E4", high: "E5" } };

export const REGRESSION_CONFIGS: readonly RegressionConfig[] = [
  { id: "alto1", ranges: [ALTO] },
  { id: "tenor1", ranges: [TENOR] },
  { id: "sop1", ranges: [SOPRANO] },
  { id: "sop+tenor", ranges: [SOPRANO, TENOR] },
  { id: "sop+alto", ranges: [SOPRANO, ALTO] },
];
