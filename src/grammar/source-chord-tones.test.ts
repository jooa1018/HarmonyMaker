import { describe, expect, it } from "vitest";

import type { ChordToneSpec, ParsedChord } from "../domain/chord/model";
import { parseChord } from "../domain/chord/parser";
import { canonicalChordTones, realizeSourceChordTone } from "./source-chord-tones";

function chord(symbol: string): ParsedChord {
  const result = parseChord(symbol);
  if (result.status !== "ok") throw new Error(`test chord failed to parse: ${symbol}`);
  return result.chord;
}

describe("frozen source chord-tone spelling", () => {
  it.each([
    ["B", 3, "D", 1], ["B", 5, "F", 1],
    ["Eb", 3, "G", 0], ["Eb", 5, "B", -1],
    ["Am", 3, "C", 0], ["Bbm", 3, "D", -1],
    ["F#m", 3, "A", 0], ["Ebm", 3, "G", -1],
    ["Ebsus4", 4, "A", -1], ["Db7#11", 11, "G", 0],
  ] as const)("realizes %s degree %i without enharmonic replacement", (symbol, degree, step, alter) => {
    const sourceChord = chord(symbol);
    const tone = sourceChord.tones.find((candidate) => candidate.degree === degree);
    expect(tone).toBeDefined();
    expect(realizeSourceChordTone(sourceChord.root, tone!)).toEqual({ step, alter });
  });

  it("reports an unrepresentable altered tone as undefined while its siblings stay representable", () => {
    const sourceChord = chord("B#7#9");
    const realized = canonicalChordTones(sourceChord.tones).map((tone) => ({ tone, pitchClass: realizeSourceChordTone(sourceChord.root, tone) }));
    const unrepresentable = realized.filter((entry) => entry.pitchClass === undefined);
    expect(unrepresentable.map((entry) => entry.tone)).toEqual([expect.objectContaining({ degree: 9, alteration: 1 })]);
    expect(realized.filter((entry) => entry.pitchClass !== undefined).length).toBeGreaterThan(0);
  });

  it("reports every tone of a chord whose exact spelling needs a triple accidental as unrepresentable", () => {
    const tone: ChordToneSpec = { degree: 1, alteration: 2, role: "root", origin: "alteration" };
    expect(realizeSourceChordTone({ step: "C", alter: 2 }, tone)).toBeUndefined();
  });
});

describe("frozen source chord semantics", () => {
  it("does not restore sus/omitted thirds", () => {
    expect(chord("Ebsus4").tones.map(({ degree }) => degree)).not.toContain(3);
    expect(chord("Cno3").tones.map(({ degree }) => degree)).not.toContain(3);
    expect(chord("Ebsus4").tones).toContainEqual(expect.objectContaining({ degree: 4, role: "suspension" }));
  });

  it("retains extensions, additions, and alterations as exact source tones", () => {
    expect(chord("Cmaj9").tones).toContainEqual(expect.objectContaining({ degree: 9, origin: "extension" }));
    expect(chord("Cadd9").tones).toContainEqual(expect.objectContaining({ degree: 9, origin: "addition" }));
    expect(chord("C7b9").tones).toContainEqual(expect.objectContaining({ degree: 9, alteration: -1, origin: "alteration" }));
  });

  it("does not invent slash bass as a vocal tone", () => {
    const sourceChord = chord("C/Bb");
    expect(sourceChord.bass).toEqual({ step: "B", alter: -1 });
    const pitchClasses = canonicalChordTones(sourceChord.tones).map((tone) => realizeSourceChordTone(sourceChord.root, tone));
    expect(pitchClasses.some((pitchClass) => pitchClass?.step === "B" && pitchClass.alter === -1)).toBe(false);
  });

  it("keeps explicit N.C. outside the ParsedChord boundary", () => {
    expect(parseChord("N.C.")).toEqual({ status: "no-chord", sourceText: "N.C." });
  });
});

describe("canonical chord-tone order", () => {
  it("orders by degree, alteration, role ordinal, and origin ordinal and removes duplicates", () => {
    const parsed = chord("Cmaj9");
    const shuffled = [...parsed.tones].reverse();
    expect(canonicalChordTones(shuffled)).toEqual(canonicalChordTones(parsed.tones));
    expect(canonicalChordTones([parsed.tones[0], ...parsed.tones]).length).toBe(canonicalChordTones(parsed.tones).length);
    const degrees = canonicalChordTones(parsed.tones).map((tone) => tone.degree);
    expect(degrees).toEqual([...degrees].sort((left, right) => left - right));
  });
});
