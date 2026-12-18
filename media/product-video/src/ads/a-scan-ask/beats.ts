/**
 * Ad A's beat grid: 120 BPM, so one beat is 15 frames at 30 fps. Every cut
 * lands on a beat, and the music script (scripts/ads/a-music.ts) reads the
 * same cues to place its stabs, riser and drop.
 */
export const BPM = 120;
export const FPS = 30;
export const FRAMES_PER_BEAT = (FPS * 60) / BPM;
export const beats = (n: number) => Math.round(n * FRAMES_PER_BEAT);

/** The cut, in beats from the top. */
export const CUES = {
  scanWord: 0,
  qr: 2,
  arrival: 4,
  askWord: 6,
  ask: 7,
  fixWord: 14,
  fix: 15,
  makeWord: 20,
  make: 21,
  montage: 26,
  approve: 28,
  mcp: 30,
  end: 32,
} as const;

export const TOTAL_BEATS = 40;

/** Where a big word lands (a stab in the music). */
export const WORD_BEATS = [CUES.scanWord, CUES.askWord, CUES.fixWord, CUES.makeWord];
