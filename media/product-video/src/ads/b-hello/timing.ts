// Ad B's clock. Plain data (no Remotion) so the music and mix scripts share it.
// Scenes cut on the beat of the 105 BPM music bed.

export const FPS = 30;
export const BPM = 105;
export const BEAT = 60 / BPM;

export type SceneId = "hello" | "ask" | "report" | "handle" | "plan" | "end";

/** [from, to) in beats; `vo` is when the line starts, in seconds after the scene's cut. */
export const BEATS: { id: SceneId; from: number; to: number; vo: number }[] = [
  { id: "hello", from: 0, to: 8, vo: 0.55 },
  { id: "ask", from: 8, to: 17, vo: 0.3 },
  { id: "report", from: 17, to: 24, vo: 0.3 },
  { id: "handle", from: 24, to: 30, vo: 0.35 },
  { id: "plan", from: 30, to: 37, vo: 0.3 },
  { id: "end", from: 37, to: 47, vo: 0.45 },
];

export const TOTAL_BEATS = BEATS[BEATS.length - 1].to;
export const TOTAL_SECONDS = TOTAL_BEATS * BEAT;
export const TOTAL_FRAMES = Math.round(TOTAL_SECONDS * FPS);

export const sceneStart = (id: SceneId) => BEATS.find((b) => b.id === id)!.from * BEAT;
export const sceneSeconds = (id: SceneId) => {
  const b = BEATS.find((x) => x.id === id)!;
  return (b.to - b.from) * BEAT;
};
/** When a scene's line starts, in seconds from the top of the ad. */
export const voStart = (id: SceneId) => sceneStart(id) + BEATS.find((b) => b.id === id)!.vo;
