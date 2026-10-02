/**
 * Score: the musical-time description of a song.
 *
 * Scenes are authored against musical positions (bars, beats, lyric lines/words),
 * never raw seconds. A TimeMap converts musical time to seconds. For the scratch
 * track the map is a constant tempo; once a real Suno take exists, the map is
 * rebuilt from beat tracking + forced-aligned word timestamps and every scene
 * re-times itself automatically.
 */

export type SectionKind =
  | 'intro'
  | 'verse'
  | 'pre'
  | 'chorus'
  | 'drop'
  | 'bridge'
  | 'break'
  | 'outro';

export interface Section {
  id: string;
  kind: SectionKind;
  label: string;
  /** first bar (0-based) */
  bar: number;
  bars: number;
  /** 0..1 arrangement intensity */
  energy: number;
  /** chord symbols, one per bar, cycled if shorter than `bars` (e.g. "Fm", "Db", "Eb", "C") */
  chords: string[];
  halfTime?: boolean;
}

/**
 * 'duet' is a second lead singer of a different gender from 'lead' (No. 08's
 * male SKEPTIC opposite the female LOOKOUT), so a lyric look can tell the two
 * characters apart. The aligner treats it like 'lead'.
 */
export type Voice = 'lead' | 'duet' | 'backing' | 'spoken' | 'whisper' | 'robot' | 'chop' | 'choir';

export interface WordTiming {
  text: string;
  /** absolute beat position (fractional) */
  beat: number;
  /** duration in beats */
  beats: number;
  /** seconds, filled in by a TimeMap / alignment */
  t0?: number;
  t1?: number;
}

export interface LyricLine {
  text: string;
  /** section id */
  section: string;
  bar: number;
  /** beat offset within the bar (default 0) */
  beat?: number;
  /** length of the sung line in beats */
  beats: number;
  voice?: Voice;
  /** MIDI note numbers for the melody guide (optional; one per word, cycled) */
  melody?: number[];
  words?: WordTiming[];
}

export interface Score {
  id: string;
  title: string;
  bpm: number;
  beatsPerBar: number;
  key: string;
  /** seconds before bar 0 beat 0 */
  leadIn: number;
  bars: number;
  sections: Section[];
  lines: LyricLine[];
}
