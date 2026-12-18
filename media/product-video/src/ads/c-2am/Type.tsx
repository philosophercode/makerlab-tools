import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS } from "../../brand";

const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const easeIn = Easing.bezier(0.7, 0, 0.84, 0);

/** 0 → 1 → 0 over a line's life: a slow rise in, a quicker fall away. */
export function presence(t: number, from: number, to: number, fadeIn = 1.0, fadeOut = 0.6) {
  const a = interpolate(t, [from, from + fadeIn], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
  const b = interpolate(t, [to - fadeOut, to], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeIn });
  return { a, b, o: a * b };
}

/**
 * One quiet line of type, centred: it rises a few pixels out of a soft blur,
 * keeps drifting while it holds (parallax against the picture), and leaves.
 */
export const Line: React.FC<{
  text: string;
  from: number;
  to: number;
  color: string;
  size?: number;
  y?: number;
  weight?: number;
  blend?: React.CSSProperties["mixBlendMode"];
}> = ({ text, from, to, color, size = 76, y = 540, weight = 500, blend }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < from || t > to) return null;
  const { a, b, o } = presence(t, from, to);
  const drift = (t - from) * -6;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        transform: `translateY(calc(-50% + ${(1 - a) * 18 + (1 - b) * -10 + drift}px))`,
        textAlign: "center",
        fontFamily: FONTS.display,
        fontWeight: weight,
        fontSize: size,
        letterSpacing: "-0.02em",
        color,
        opacity: o,
        filter: `blur(${(1 - a) * 8 + (1 - b) * 4}px)`,
        mixBlendMode: blend,
      }}
    >
      {text}
    </div>
  );
};
