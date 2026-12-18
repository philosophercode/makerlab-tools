import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS } from "../../brand";

export type BubbleStyle = { bg: string; ink: string; accent: string; kicker: string };

/**
 * The spoken line as a big chat bubble: it pops in as the voice starts and
 * its words land in step with the narration (the burned-in caption). The
 * tail points at the device that is "talking". A mono kicker sits beneath.
 */
export const Bubble: React.FC<{
  text: string;
  /** Scene-local seconds the voice starts, and how long it speaks. */
  at: number;
  dur: number;
  left: number;
  top: number;
  maxWidth: number;
  size?: number;
  tail: "left" | "right" | "down";
  look: BubbleStyle;
  kicker?: string;
  /** Words (exact, punctuation included) drawn in the accent colour. */
  accent?: string[];
  /** Which side the kicker sits on (default: under the tail), and whether it gets a chip behind it. */
  kickerSide?: "left" | "right";
  kickerChip?: string;
}> = ({ text, at, dur, left, top, maxWidth, size = 112, tail, look, kicker, accent = [], kickerSide, kickerChip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pop = spring({ frame: frame - Math.round((at - 0.18) * fps), fps, config: { damping: 11, stiffness: 170, mass: 0.7 } });
  // "\n" in the text breaks the line; words are timed across the whole line.
  const rows = text.split("\n").map((r) => r.split(" "));
  const words = rows.flat();
  // Word onsets: spread over the line in proportion to their length.
  const weights = words.map((w) => w.replace(/[^\w']/g, "").length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const onsets = weights.map((w) => {
    const o = at + (acc / total) * dur * 0.92;
    acc += w;
    return o;
  });
  const kick = spring({ frame: frame - Math.round((at + dur * 0.6) * fps), fps, config: { damping: 18, stiffness: 120 } });
  const side = kickerSide ?? (tail === "right" ? "right" : "left");
  const origin = tail === "left" ? "0% 100%" : tail === "right" ? "100% 100%" : "50% 100%";
  const pad = size * 0.36;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        maxWidth,
        width: tail === "down" ? maxWidth : undefined,
        display: "flex",
        flexDirection: "column",
        alignItems: tail === "right" ? "flex-end" : tail === "down" ? "center" : "flex-start",
      }}
    >
      <div
        style={{
          position: "relative",
          background: look.bg,
          color: look.ink,
          borderRadius: size * 0.42,
          padding: `${pad * 0.72}px ${pad}px ${pad * 0.82}px`,
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: size,
          lineHeight: 1.0,
          letterSpacing: "-0.035em",
          transform: `scale(${0.55 + 0.45 * pop}) rotate(${(1 - pop) * (tail === "right" ? 6 : -6)}deg)`,
          transformOrigin: origin,
          opacity: interpolate(pop, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }),
          boxShadow: "0 30px 60px -30px rgba(20,10,0,0.45)",
        }}
      >
        {rows.map((row, r) => (
          <div key={r} style={{ whiteSpace: "nowrap" }}>
            {row.map((w, j) => {
          const i = rows.slice(0, r).reduce((n, x) => n + x.length, 0) + j;
          const p = spring({ frame: frame - Math.round((onsets[i] - 0.06) * fps), fps, config: { damping: 13, stiffness: 200, mass: 0.6 } });
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                marginRight: j < row.length - 1 ? "0.24em" : 0,
                opacity: interpolate(p, [0, 0.4], [0.12, 1], { extrapolateRight: "clamp" }),
                transform: `translateY(${(1 - p) * 0.22 * size}px)`,
                color: accent.includes(w) ? look.accent : undefined,
              }}
            >
              {w}
            </span>
          );
            })}
          </div>
        ))}
        <Tail side={tail} color={look.bg} size={size} />
      </div>
      {kicker && (
        <div
          style={{
            marginTop: size * 0.42,
            marginLeft: side === "right" ? 0 : pad * 0.4,
            marginRight: side === "right" ? pad * 0.4 : 0,
            alignSelf: side === "right" ? "flex-end" : "flex-start",
            background: kickerChip,
            padding: kickerChip ? "10px 18px" : undefined,
            borderRadius: 10,
            fontFamily: FONTS.mono,
            fontWeight: 500,
            fontSize: 26,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: look.kicker,
            opacity: kick * (t > 0 ? 1 : 0),
            transform: `translateY(${(1 - kick) * 14}px)`,
          }}
        >
          {kicker}
        </div>
      )}
    </div>
  );
};

/** The chat-bubble tail: a curved notch at the bottom corner. */
const Tail: React.FC<{ side: "left" | "right" | "down"; color: string; size: number }> = ({ side, color, size }) => {
  const w = size * 0.5;
  const h = size * 0.42;
  const pos: React.CSSProperties =
    side === "left"
      ? { left: size * 0.18, bottom: -h + 2 }
      : side === "right"
        ? { right: size * 0.18, bottom: -h + 2, transform: "scaleX(-1)" }
        : { left: "50%", bottom: -h + 2, marginLeft: -w / 2 };
  return (
    <svg width={w} height={h} viewBox="0 0 50 42" style={{ position: "absolute", ...pos }}>
      <path d="M0 0 H34 C30 16 36 30 50 42 C26 40 8 28 0 0 Z" fill={color} />
    </svg>
  );
};
