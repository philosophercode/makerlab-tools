import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, FONTS } from "../../brand";
import type { Format } from "../../layout";

/** A short line over full-frame footage, bottom-left in an ink pill. */
export const Caption: React.FC<{ text: string; format: Format }> = ({ text, format }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [1, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  const landscape = format === "landscape";
  return (
    <div
      style={{
        position: "absolute",
        left: landscape ? 72 : 60,
        bottom: landscape ? 64 : 150,
        padding: landscape ? "18px 30px" : "22px 34px",
        borderRadius: 999,
        background: "rgba(23,23,23,0.92)",
        color: COLORS.background,
        fontFamily: FONTS.display,
        fontWeight: 600,
        fontSize: landscape ? 46 : 52,
        letterSpacing: "-0.01em",
        display: "flex",
        alignItems: "center",
        gap: 18,
        opacity: o,
        transform: `translateY(${(1 - o) * 16}px)`,
        boxShadow: "0 24px 60px -24px rgba(0,0,0,0.55)",
      }}
    >
      <span style={{ width: landscape ? 16 : 18, height: landscape ? 16 : 18, background: COLORS.primary, display: "inline-block" }} />
      {text}
    </div>
  );
};
