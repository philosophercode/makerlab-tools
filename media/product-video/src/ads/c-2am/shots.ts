import type { Shot } from "../../edit";

/**
 * The cut for Ad C, in each clip's own seconds (see src/edit.ts for the
 * types). The phone's segments sum to 9.6 s and put the answer on CUE.answer.
 */
export const PHONE: Shot = {
  clip: "phone-ask",
  device: "phone",
  segments: [
    { from: 0.7, to: 2.2, rate: 1 }, // arrived from the QR code
    { from: 3.9, to: 6.9, rate: 2 }, // the question, typed
    { from: 6.9, to: 15.0, rate: 8.1 }, // waiting, quickly
    { from: 15.0, to: 18.2, rate: 1 }, // the answer, and the push into its citation
    { from: 18.2, to: 20.6, rate: 1 }, // the manual pages it read
  ],
  cursor: true,
  camera: [
    { at: 0, s: 1, dur: 0 },
    { at: 15.25, s: 2.55, x: 158, y: 252, dur: 3.0 },
    { at: 18.35, s: 2.45, x: 196, y: 372, dur: 1.5 },
  ],
  highlights: [
    { from: 15.6, to: 18.3, mark: "citation", pad: 4 },
    { from: 19.4, to: 20.6, box: { x: 20, y: 369, width: 352, height: 26 }, pad: 3 },
  ],
};

export const STAFF: Shot = {
  clip: "intake-approve",
  device: "desktop",
  segments: [{ from: 10.0, to: 13.1, rate: 1.1 }],
  cursor: true,
  camera: [
    { at: 0, s: 2.6, x: 340, y: 630, dur: 0 },
    { at: 11.68, s: 2.4, x: 420, y: 390, dur: 0.6 },
  ],
  highlights: [
    { from: 10.2, to: 11.65, mark: "approve", pad: 6 },
    { from: 12.1, to: 13.2, box: { x: 32, y: 334, width: 640, height: 100 }, pad: 4 },
  ],
};

export const MCP: Shot = {
  clip: "mcp",
  device: "desktop",
  segments: [{ from: 0.4, to: 3.4, rate: 1 }],
  cursor: true,
  camera: [
    { at: 0, s: 2.1, x: 720, y: 400, dur: 0 },
    { at: 0.6, s: 2.28, x: 720, y: 430, dur: 2.6 },
  ],
  highlights: [{ from: 1.4, to: 3.4, box: { x: 280, y: 436, width: 880, height: 40 }, pad: 6 }],
};
