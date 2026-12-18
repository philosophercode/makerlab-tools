// Ad B ("Hello, machine."): the spoken lines, one per beat. Plain data so the
// TTS and mix scripts (Node) and the composition (Remotion) share it.

/** `say` is what the voice reads when it differs from the caption; `show` is the caption with line breaks. */
export type Line = { id: string; text: string; say?: string; show?: string };

export const LINES: Line[] = [
  { id: "hello", text: "Hi! I'm the 3D printer.", show: "Hi! I'm the\n3D printer." },
  { id: "ask", text: "Ask me anything.", show: "Ask me\nanything." },
  { id: "report", text: "Something wrong? Tell me.", show: "Something wrong?\nTell me." },
  { id: "handle", text: "We'll handle it." },
  { id: "plan", text: "Plan your next build.", show: "Plan your\nnext build." },
  { id: "end", text: "MakerLAB AI. Every machine has answers.", say: "Maker Lab A I — every machine has answers." },
];
