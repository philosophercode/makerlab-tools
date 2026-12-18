import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLORS, FONTS } from "../../brand";
import type { Format } from "../../layout";

/**
 * The section's word beside the footage (left of the phone in 16:9, above it
 * in 9:16), with one short line under it.
 */
export const SideWord: React.FC<{ word: string; line: string; format: Format }> = ({ word, line, format }) => {
  const frame = useCurrentFrame();
  const lineIn = interpolate(frame, [3, 11], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  const landscape = format === "landscape";
  return (
    <AbsoluteFill
      style={
        landscape
          ? { left: 150, width: 700, justifyContent: "center" }
          : { top: 110, height: 330, alignItems: "center", justifyContent: "center", textAlign: "center" }
      }
    >
      <div style={{ fontFamily: FONTS.display, fontWeight: 700, fontSize: landscape ? 230 : 190, letterSpacing: "-0.045em", lineHeight: 0.95, color: COLORS.ink }}>
        {word}
        <span style={{ color: COLORS.primary }}>.</span>
      </div>
      <div
        style={{
          marginTop: landscape ? 34 : 22,
          fontFamily: FONTS.display,
          fontWeight: 500,
          fontSize: landscape ? 44 : 44,
          lineHeight: 1.2,
          color: COLORS.inkMuted,
          maxWidth: landscape ? 600 : 900,
          opacity: lineIn,
          transform: `translateY(${(1 - lineIn) * 14}px)`,
        }}
      >
        {line}
      </div>
    </AbsoluteFill>
  );
};
