/**
 * Regression metric instrument (design Appendix B.4; the code below is normative and must not be tuned).
 * Rows are the per-phrase local decision grid; a line is one generated track's sounding MIDI number per row
 * (null = rest). Quantities are pooled by the caller.
 */
export interface RegressionRow {
  /** Lead pitch as a MIDI number; null when the lead rests. */
  readonly leadMidi: number | null;
  /** Realized Source chord-tone pitch classes; null unless the chord span status is ok. */
  readonly chordPcs: readonly number[] | null;
  /** Row duration in quarter notes (exact for the binary fractions used by the corpus). */
  readonly beats: number;
  readonly phraseId: string;
}

export interface Stats {
  beats: number;
  thirdSixth: number;
  second: number;
  hollow: number;
  tritone: number;
  offChord: number;
  moves: number;
  leaps5: number;
  maxLeap: number;
  motion: number;
  follows: number;
  held: number;
  stepLeadLeaps: number;
  rests: number;
  finals: number;
  final36: number;
  finalSmooth: number;
}

export interface PairStats {
  beats: number;
  doubled: number;
  parallel: number;
  jointMoves: number;
}

export const emptyStats = (): Stats => ({
  beats: 0, thirdSixth: 0, second: 0, hollow: 0, tritone: 0, offChord: 0, moves: 0, leaps5: 0, maxLeap: 0, motion: 0,
  follows: 0, held: 0, stepLeadLeaps: 0, rests: 0, finals: 0, final36: 0, finalSmooth: 0,
});

export const emptyPairStats = (): PairStats => ({ beats: 0, doubled: 0, parallel: 0, jointMoves: 0 });

export function measure(rows: readonly RegressionRow[], line: readonly (number | null)[], s: Stats): void {
  let prev: { lead: number; h: number; phrase: string } | undefined;
  rows.forEach((row, i) => {
    const h = line[i];
    if (row.leadMidi === null || row.chordPcs === null) { prev = undefined; return; }
    if (h === null) { s.rests += row.beats; prev = undefined; return; }
    const cls = Math.abs(h - row.leadMidi) % 12;
    s.beats += row.beats;
    if ([3, 4, 8, 9].includes(cls)) s.thirdSixth += row.beats;
    else if ([1, 2, 10, 11].includes(cls)) s.second += row.beats;
    else if (cls === 6) s.tritone += row.beats;
    else s.hollow += row.beats;
    if (!row.chordPcs.includes(h % 12)) s.offChord += row.beats;
    let approach = 0;
    if (prev && prev.phrase === row.phraseId) {
      const move = Math.abs(h - prev.h); const leadMove = row.leadMidi - prev.lead;
      s.moves += 1; s.motion += move; s.maxLeap = Math.max(s.maxLeap, move); approach = move;
      if (move >= 5) s.leaps5 += 1;
      if (move >= 5 && leadMove !== 0 && Math.abs(leadMove) <= 2) s.stepLeadLeaps += 1;
      if (move === 0 && leadMove !== 0) s.held += 1;
      if (h - prev.h !== 0 && Math.sign(h - prev.h) === Math.sign(leadMove) && Math.abs(move - Math.abs(leadMove)) <= 1) s.follows += 1;
    }
    const isFinal = !rows.slice(i + 1).some((later, j) => later.phraseId === row.phraseId && line[i + 1 + j] !== null);
    if (isFinal) {
      s.finals += 1;
      if (row.chordPcs.includes(h % 12) && [3, 4, 8, 9].includes(cls)) s.final36 += 1;
      if (approach <= 4) s.finalSmooth += 1;
    }
    prev = { lead: row.leadMidi, h, phrase: row.phraseId };
  });
}

export function measurePair(
  rows: readonly RegressionRow[],
  a: readonly (number | null)[],
  b: readonly (number | null)[],
  p: PairStats,
): void {
  rows.forEach((row, i) => {
    if (row.leadMidi === null || a[i] === null || b[i] === null) return;
    p.beats += row.beats;
    if (new Set([row.leadMidi % 12, a[i]! % 12, b[i]! % 12]).size < 3) p.doubled += row.beats;
    const [pa, pb] = [a[i - 1], b[i - 1]];
    if (i > 0 && pa != null && pb != null && rows[i - 1].phraseId === row.phraseId && a[i] !== pa && b[i] !== pb) {
      p.jointMoves += 1;
      const before = Math.abs(pa - pb) % 12; const after = Math.abs(a[i]! - b[i]!) % 12;
      if (before === after && (after === 0 || after === 7)) p.parallel += 1;
    }
  });
}
