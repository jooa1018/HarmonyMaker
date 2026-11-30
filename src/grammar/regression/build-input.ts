import { APPLICATION_ALGORITHM_VERSION_REGISTRY } from "../../app/algorithm-version-registry";
import { parseChord } from "../../domain/chord/parser";
import { resolveEffectiveArrangementConfig, type ArrangementPresetId } from "../../domain/config";
import { semanticDigest } from "../../domain/digest/canonical";
import { digestMusicalSource } from "../../domain/digest/source";
import { addFractions, fraction, type Fraction } from "../../domain/fraction";
import {
  digestPerformanceSequence,
  digestSourceChordProjection,
  resolveEffectiveChordTimeline,
} from "../../domain/harmony/chord-timeline";
import {
  harmonyTrackId,
  leadEventId,
  lyricTokenId,
  performerId,
  phraseRegionId,
  sectionDefinitionId,
  sectionOccurrenceId,
  sourceChordEventId,
  sourceMeasureId,
} from "../../domain/ids";
import { COMMON_TIME, COMPOUND_DUPLE, timeSignature, type TimeSignature } from "../../domain/meter";
import { expandRepeats } from "../../domain/performance/repeat";
import {
  SOURCE_LEAD_TRACK,
  type PerformerProfile,
  type PerformerTrackAssignment,
  type VocalTrackPlan,
} from "../../domain/performer";
import { pitchMidiNumber, type Alter, type SpelledPitch, type Step } from "../../domain/pitch";
import { atomizeSourceLead } from "../../domain/source/atomization";
import type { LeadEvent, LyricToken, SongSourceDocument, SourceMeasure } from "../../domain/source/model";
import { normalizeSongSourceDocument } from "../../domain/source/normalize";
import { computeSourceProvenanceDigest } from "../../domain/source/provenance";
import { musicalRange } from "../../domain/time";
import { loadFrozenWagAuthority } from "../authority";
import type { WagLifecycleInput } from "../lifecycle";
import type { RegressionConfig, RegressionMeter, RegressionSong, RegressionVoicing } from "./songs";

export function regressionPitch(text: string): SpelledPitch {
  const match = /^([A-G])(##|bb|#|b)?(-?\d)$/.exec(text);
  if (!match) throw new RangeError(`regression pitch is malformed: ${text}`);
  const alter = ({ "": 0, "#": 1, "##": 2, b: -1, bb: -2 } as const)[(match[2] ?? "") as "" | "#" | "##" | "b" | "bb"] as Alter;
  return { step: match[1] as Step, alter, octave: Number(match[3]) };
}

function parseDuration(text: string | undefined): Fraction {
  if (!text) return fraction(1);
  const [numerator, denominator] = text.split("/").map(Number);
  return fraction(numerator, denominator ?? 1);
}

const METERS: Readonly<Record<RegressionMeter, { readonly time: TimeSignature; readonly duration: Fraction }>> = {
  "4/4": { time: COMMON_TIME, duration: fraction(4) },
  "2/4": { time: timeSignature(2, 4, [1, 1]), duration: fraction(2) },
  "6/8": { time: COMPOUND_DUPLE, duration: fraction(3) },
};

function leadMeasure(song: RegressionSong, measureIndex: number): SourceMeasure {
  const meter = METERS[song.meters?.[measureIndex] ?? "4/4"];
  const lyrics: LyricToken[] = [];
  const events: LeadEvent[] = [];
  let onset = fraction(0);
  let pendingTieStop = false;
  song.measures[measureIndex].trim().split(/\s+/).forEach((token, ordinal) => {
    const tieStart = token.endsWith("~");
    const [head, durationText] = (tieStart ? token.slice(0, -1) : token).split(":");
    const duration = parseDuration(durationText);
    const id = leadEventId(measureIndex, ordinal);
    if (head === "r") {
      events.push({ kind: "rest", id, sourceMeasureId: sourceMeasureId(measureIndex), onset, duration });
      pendingTieStop = false;
    } else {
      const tokenId = lyricTokenId(measureIndex, ordinal, 1, 0);
      const hasLyric = !pendingTieStop;
      if (hasLyric) {
        lyrics.push({ id: tokenId, text: "la", syllabic: "single", leadEventId: id, verse: 1, extend: tieStart, emphasis: "none" });
      }
      events.push({
        kind: "note",
        id,
        sourceMeasureId: sourceMeasureId(measureIndex),
        onset,
        duration,
        pitch: regressionPitch(head),
        tieStart,
        tieStop: pendingTieStop,
        lyricTokenIds: hasLyric ? [tokenId] : [],
      });
      pendingTieStop = tieStart;
    }
    onset = addFractions(onset, duration);
  });
  if (onset.n * meter.duration.d !== meter.duration.n * onset.d) {
    throw new RangeError(`measure ${measureIndex} of ${song.name} does not fill its meter`);
  }
  const chordText = (song.chords[measureIndex] ?? "").trim();
  const chordEvents = chordText === "" ? [] : chordText.split(/\s+/).map((token, ordinal) => {
    const [symbol, at] = token.split("@");
    const parsed = parseChord(symbol);
    if (parsed.status === "failed" || parsed.status === "carry") throw new RangeError(`regression chord is not resolved: ${symbol}`);
    return {
      id: sourceChordEventId(measureIndex, ordinal),
      sourceMeasureId: sourceMeasureId(measureIndex),
      onset: parseDuration(at ?? "0"),
      sourceText: symbol,
      parseResult: parsed,
      source: "manual" as const,
      confirmation: "confirmed" as const,
    };
  });
  return {
    id: sourceMeasureId(measureIndex),
    number: measureIndex + 1,
    implicit: false,
    time: meter.time,
    duration: meter.duration,
    leadEvents: events,
    chordEvents,
    lyricTokens: lyrics,
    textEvents: [],
    repeat: { startRepeat: false },
  };
}

function performerForVoicing(ordinal: number, voicing: RegressionVoicing): PerformerProfile {
  const hardRange = { low: regressionPitch(voicing.low), high: regressionPitch(voicing.high) };
  return {
    id: performerId(ordinal),
    displayName: `Harmony ${ordinal}`,
    hardRange,
    comfortableRange: { low: regressionPitch(voicing.comfortable.low), high: regressionPitch(voicing.comfortable.high) },
  };
}

/**
 * Builds a complete multi-measure `WagLifecycleInput` for a regression song and voicing configuration
 * (design Appendix B.3). The source document is normalized first and only then digested; digesting the
 * un-normalized document makes the engine block with SOURCE_REVISION_MISMATCH.
 */
export async function buildRegressionInput(
  song: RegressionSong,
  config: RegressionConfig,
  presetId: ArrangementPresetId,
): Promise<WagLifecycleInput> {
  const measures = song.measures.map((_, measureIndex) => leadMeasure(song, measureIndex));
  const expansion = expandRepeats(measures, APPLICATION_ALGORITHM_VERSION_REGISTRY.performanceExpanderVersion);
  if (expansion.status !== "complete") throw new RangeError(expansion.code);
  const count = measures.length;
  const sectionDefinition = {
    id: sectionDefinitionId(0, count, "chorus", 0),
    type: "chorus" as const,
    label: song.name,
    sourceMeasureIds: measures.map((measure) => measure.id),
    confirmation: "confirmed" as const,
  };
  const sectionOccurrence = {
    id: sectionOccurrenceId(0, count, 0),
    sectionDefinitionId: sectionDefinition.id,
    occurrenceIndex: 0,
    variant: "base" as const,
    lyricVerseIndex: 1,
    startPerformanceMeasureIndex: 0,
    endPerformanceMeasureIndexExclusive: count,
  };
  const phraseRegions = song.phrases.map(([start, end]) => {
    const range = musicalRange(
      { performanceMeasureIndex: start, offset: fraction(0) },
      { performanceMeasureIndex: end, offset: fraction(0) },
    );
    return { id: phraseRegionId(0, range.start, range.end), sectionOccurrenceId: sectionOccurrence.id, range, boundarySource: "manual" as const };
  });
  const rights = { basis: "self-authored" as const, allowedUses: ["evaluation", "generation", "share"] as const };
  const draft: SongSourceDocument = normalizeSongSourceDocument({
    schemaVersion: 9,
    documentId: `regression:${song.name}`,
    revisionOrdinal: 0,
    revisionDigest: "" as never,
    revisionHistory: [],
    revisionHistoryDigest: await semanticDigest({ projectionSchema: "hm-fixture-revision-history-v1", fixtureId: song.name }),
    sourceProvenanceDigest: await computeSourceProvenanceDigest({ rights }),
    title: song.name,
    defaultKey: { tonic: { step: song.key.step, alter: song.key.alter }, mode: song.key.mode },
    defaultTempo: { beatUnit: 4 as const, dotted: false, bpm: 76 },
    sourceMeasures: measures,
    performanceSequence: expansion.sequence,
    sectionDefinitions: [sectionDefinition],
    sectionOccurrences: [sectionOccurrence],
    phraseRegions,
    rights,
  });
  const revisionDigest = await digestMusicalSource(draft);
  const source: SongSourceDocument = { ...draft, revisionDigest };
  const [sourceChordProjectionDigest, performanceSequenceDigest] = await Promise.all([
    digestSourceChordProjection(source.sourceMeasures),
    digestPerformanceSequence(source.performanceSequence, source.sourceMeasures),
  ]);
  const timelineState = await resolveEffectiveChordTimeline({
    sourceMeasures: source.sourceMeasures,
    performanceSequence: source.performanceSequence,
    sourceChordProjectionDigest,
    performanceSequenceDigest,
    policy: { gapPolicy: "block-gap" },
    resolverVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.chordTimelineResolverVersion,
    expectedResolverVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.chordTimelineResolverVersion,
  });
  if (timelineState.status !== "resolved") throw new RangeError(`regression chord timeline did not resolve for ${song.name}`);
  const atomization = await atomizeSourceLead({
    sourceMeasures: source.sourceMeasures,
    performanceSequence: source.performanceSequence,
    sectionOccurrences: source.sectionOccurrences,
    phraseRegions: source.phraseRegions,
    chordTimeline: timelineState.timeline,
    musicalSourceDigest: revisionDigest,
    atomizerVersion: APPLICATION_ALGORITHM_VERSION_REGISTRY.sourceLeadAtomizerVersion,
  });
  const leadPitches = measures
    .flatMap((measure) => measure.leadEvents.flatMap((event) => event.kind === "note" ? [event.pitch] : []))
    .sort((left, right) => pitchMidiNumber(left) - pitchMidiNumber(right));
  const leadRange = { low: leadPitches[0], high: leadPitches[leadPitches.length - 1] };
  const performers: PerformerProfile[] = [
    { id: performerId(0), displayName: "Lead", hardRange: leadRange, comfortableRange: leadRange },
    ...config.ranges.map((voicing, index) => performerForVoicing(index + 1, voicing)),
  ];
  const trackPlans: VocalTrackPlan[] = [
    SOURCE_LEAD_TRACK,
    ...config.ranges.map((_, index): VocalTrackPlan => ({
      kind: "generated-harmony",
      id: harmonyTrackId((index + 1) as 1 | 2),
      displayLabel: `Harmony ${index + 1}`,
      canonicalOrdinal: (index + 1) as 1 | 2,
      enabled: true,
    })),
  ];
  const assignments: PerformerTrackAssignment[] = trackPlans.map((track, index) => ({
    trackPlanId: track.id,
    performerId: performers[index].id,
  }));
  const authority = await loadFrozenWagAuthority();
  const userCaps = { maxHarmonyTracks: Math.min(2, config.ranges.length) as 0 | 1 | 2, allowOctaveDouble: true } as const;
  const effectiveConfig = await resolveEffectiveArrangementConfig({
    registry: authority.presetProfiles,
    expectedPresetProfileVersion: authority.presetProfiles.presetProfileVersion,
    mode: { profileId: "worship-band-v1", harmonicContext: "band-supported" },
    presetId,
    userCaps,
    assignedEnabledHarmonyTrackCount: config.ranges.length,
  });
  return {
    source,
    effectiveChordTimeline: timelineState.timeline,
    sourceLeadAtomization: atomization,
    effectiveConfig,
    userCaps,
    performers,
    trackPlans,
    assignments,
  };
}
