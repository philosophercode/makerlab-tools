import type { CameraMove, Highlight, Shot } from "../../edit";
import type { Format } from "../../layout";

/** A shot, with its own camera (and rings) for the 9:16 cut where the 16:9 framing would clip. */
export type AdShotDef = Shot & { portraitCamera?: CameraMove[]; portraitHighlights?: Highlight[] };

export function forFormat(shot: AdShotDef, format: Format): Shot {
  if (format === "landscape") return shot;
  return { ...shot, camera: shot.portraitCamera ?? shot.camera, highlights: shot.portraitHighlights ?? shot.highlights };
}

/** 9:16 phones fill the frame already: no zoom. */
const PHONE_PORTRAIT: CameraMove[] = [{ at: 0, s: 1, dur: 0 }];

/**
 * Ad A's footage, in source seconds of each clip (see src/edit.ts for the
 * conventions). Each shot's segments add up to its slot in beats.ts at
 * 120 BPM: fast through typing and waiting, real time on the payoff.
 */

/** Scan: 1 s, the phone landing on the machine's page from the QR code. */
export const ARRIVAL: AdShotDef = {
  clip: "phone-ask",
  device: "phone",
  segments: [{ from: 0.4, to: 1.4, rate: 1 }],
  cursor: false,
  portraitCamera: PHONE_PORTRAIT,
  camera: [{ at: 0, s: 1.5, x: 196, y: 282, dur: 0 }],
  highlights: [{ from: 0.4, to: 1.4, mark: "arrival", pad: 4 }],
};

/** Ask: 3.5 s, the question typed, the wait, the answer and its manual pages. */
export const ASK: AdShotDef = {
  clip: "phone-ask",
  device: "phone",
  segments: [
    { from: 3.9, to: 6.7, rate: 4 },
    { from: 6.7, to: 15.1, rate: 28 },
    { from: 15.1, to: 16.3, rate: 1 },
    { from: 18.9, to: 20.2, rate: 1 },
  ],
  cursor: true,
  portraitCamera: PHONE_PORTRAIT,
  camera: [
    { at: 0, s: 1.35, x: 196, y: 640, dur: 0 },
    { at: 15.1, s: 1.9, x: 196, y: 220, dur: 0.3 },
    { at: 18.9, s: 1.9, x: 196, y: 330, dur: 0.3 },
  ],
  highlights: [
    { from: 15.25, to: 16.3, mark: "citation", pad: 5 },
    { from: 18.9, to: 20.2, box: { x: 18, y: 362, width: 356, height: 64 }, pad: 2 },
  ],
};

/** Fix: 2.5 s, one sentence and the ticket is filed. */
export const FIX: AdShotDef = {
  clip: "phone-report",
  device: "phone",
  segments: [
    { from: 0.8, to: 6.3, rate: 5.5 / 0.7 },
    { from: 6.3, to: 29.9, rate: 23.6 / 0.4 },
    { from: 29.9, to: 31.3, rate: 1 },
  ],
  cursor: true,
  portraitCamera: PHONE_PORTRAIT,
  camera: [
    { at: 0, s: 1.3, x: 196, y: 700, dur: 0 },
    { at: 29.9, s: 1.9, x: 196, y: 560, dur: 0.3 },
  ],
  highlights: [{ from: 30.0, to: 31.3, mark: "ticket", pad: 6 }],
};

/** Make: 2.5 s, a build planned across the lab's machines. */
export const MAKE: AdShotDef = {
  clip: "plan",
  device: "desktop",
  path: "/",
  segments: [
    { from: 4.3, to: 8.3, rate: 10 },
    { from: 8.3, to: 22.35, rate: 14.05 / 0.4 },
    { from: 22.35, to: 24.05, rate: 1 },
  ],
  cursor: true,
  camera: [
    { at: 0, s: 1.7, x: 1180, y: 720, dur: 0 },
    { at: 8.3, s: 1.7, x: 1200, y: 420, dur: 0.3 },
    { at: 22.35, s: 2.1, x: 1220, y: 300, dur: 0.35 },
  ],
  highlights: [{ from: 22.5, to: 24.05, mark: "training", pad: 6 }],
};

/** Montage, 1 s each: the lab screen, staff approving, the MCP address. */
export const KIOSK: AdShotDef = {
  clip: "kiosk",
  device: "tv",
  segments: [{ from: 0.5, to: 1.5, rate: 1 }],
  camera: [
    { at: 0, s: 1.12, x: 960, y: 520, dur: 0 },
    { at: 0.5, s: 1.2, x: 960, y: 520, dur: 1 },
  ],
  portraitCamera: [
    { at: 0, s: 1.2, x: 1300, y: 540, dur: 0 },
    { at: 0.5, s: 1.26, x: 1300, y: 540, dur: 1 },
  ],
};

export const APPROVE: AdShotDef = {
  clip: "intake-approve",
  device: "desktop",
  path: "/admin/intake/…",
  segments: [{ from: 11.0, to: 12.0, rate: 1 }],
  cursor: true,
  camera: [{ at: 0, s: 2.4, x: 300, y: 700, dur: 0 }],
  portraitCamera: [{ at: 0, s: 2.0, x: 340, y: 700, dur: 0 }],
  highlights: [{ from: 11.0, to: 12.0, mark: "approve", pad: 6 }],
};

export const MCP: AdShotDef = {
  clip: "mcp",
  device: "desktop",
  path: "/mcp",
  segments: [{ from: 1.6, to: 2.6, rate: 1 }],
  cursor: true,
  camera: [
    { at: 0, s: 1.7, x: 720, y: 400, dur: 0 },
    { at: 1.6, s: 1.8, x: 720, y: 400, dur: 1 },
  ],
  portraitCamera: [
    { at: 0, s: 1.4, x: 600, y: 400, dur: 0 },
    { at: 1.6, s: 1.45, x: 600, y: 400, dur: 1 },
  ],
  portraitHighlights: [{ from: 1.9, to: 2.6, box: { x: 282, y: 485, width: 48, height: 22 }, pad: 6 }],
  highlights: [{ from: 1.6, to: 2.6, mark: "addresses", pad: 6 }],
};
