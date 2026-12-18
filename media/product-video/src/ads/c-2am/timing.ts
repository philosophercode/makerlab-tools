/**
 * Ad C, "2 a.m.": the cue sheet shared by the picture (Ad.tsx) and the score
 * (scripts/ads/c-music.ts), so every cut and line lands on a musical phrase.
 * Seconds on the final timeline. 75 BPM: one beat is 0.8 s (24 frames).
 */
export const FPS = 30;
export const BPM = 75;
export const BEAT = 60 / BPM;

export const CUE = {
  time: 0.8, // "2:07 a.m."
  failed: 3.2, // "The print failed."
  nobody: 5.6, // "Nobody's in the lab."
  qr: 8.0, // the label, lit in the dark
  scan: 8.8, // the scan lands
  phone: 9.6, // the phone glows on
  answer: 13.6, // the answer appears
  push: 14.0, // slow push into the cited page
  fixed: 19.2, // "Fixed."
  warm: 20.4, // night gives way to day
  wall: 22.4, // "On the wall."
  staff: 24.8, // "For the staff."
  ai: 27.2, // "In your own AI."
  end: 29.6, // end card
  total: 33.6,
} as const;

export const TOTAL_FRAMES = Math.round(CUE.total * FPS);
export const f = (s: number) => Math.round(s * FPS);

/** The harmony under each stretch, as MIDI notes (low to high), from `at`. */
export const CHORDS: { at: number; notes: number[]; label: string }[] = [
  { at: 0.0, notes: [45, 52, 59, 60, 64], label: "Am9" },
  { at: 3.2, notes: [41, 48, 57, 60, 64], label: "Fmaj7" },
  { at: 6.4, notes: [45, 52, 59, 60, 64], label: "Am9" },
  { at: 9.6, notes: [41, 48, 57, 59, 64], label: "Fmaj7#11" },
  { at: 12.8, notes: [38, 45, 57, 60, 64], label: "Dm9" },
  { at: 16.0, notes: [40, 47, 57, 59, 64], label: "Esus4" },
  { at: 17.6, notes: [40, 47, 56, 59, 64], label: "E" },
  { at: 19.2, notes: [36, 43, 55, 62, 64, 67], label: "Cadd9" },
  { at: 22.4, notes: [41, 48, 57, 60, 64, 69], label: "Fmaj7" },
  { at: 24.8, notes: [45, 52, 55, 60, 64, 67], label: "Am7" },
  { at: 27.2, notes: [43, 50, 55, 60, 62, 67], label: "Gsus" },
  { at: 29.6, notes: [36, 43, 55, 59, 62, 64, 67], label: "Cmaj9" },
];

/** The piano-like motif: [time, midi, velocity]. Lines and cuts sit on these. */
export const PLUCKS: [number, number, number][] = [
  [CUE.time, 76, 0.55],
  [CUE.failed, 72, 0.5],
  [CUE.nobody, 69, 0.5],
  [CUE.nobody + 1.2, 64, 0.3],
  [CUE.scan, 88, 0.28],
  [CUE.scan + 0.12, 95, 0.2],
  [CUE.phone, 64, 0.45],
  [CUE.phone + 0.4, 71, 0.38],
  [CUE.phone + 0.8, 76, 0.34],
  [CUE.answer, 76, 0.5],
  [CUE.answer + 0.4, 74, 0.35],
  [CUE.answer + 0.8, 72, 0.32],
  [CUE.push + 2.4, 69, 0.3],
  [CUE.fixed, 60, 0.6],
  [CUE.fixed + 0.2, 64, 0.5],
  [CUE.fixed + 0.4, 67, 0.5],
  [CUE.fixed + 0.6, 74, 0.5],
  [CUE.fixed + 1.6, 76, 0.38],
  [CUE.wall, 72, 0.5],
  [CUE.wall + 0.8, 76, 0.3],
  [CUE.staff, 72, 0.5],
  [CUE.staff + 0.8, 79, 0.3],
  [CUE.ai, 74, 0.5],
  [CUE.ai + 0.8, 79, 0.32],
  [CUE.end, 72, 0.55],
  [CUE.end + 0.2, 76, 0.45],
  [CUE.end + 0.4, 79, 0.45],
  [CUE.end + 0.6, 83, 0.42],
  [CUE.end + 1.2, 84, 0.35],
];
