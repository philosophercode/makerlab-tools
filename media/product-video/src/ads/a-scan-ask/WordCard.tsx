import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLORS, FONTS } from "../../brand";
import type { Format } from "../../layout";

/** One huge word on black, landing on the beat: "Scan." with an orange full stop. */
export const WordCard: React.FC<{ word: string; format: Format }> = ({ word, format }) => {
  const frame = useCurrentFrame();
  // A hard cut, then a four-frame snap from slightly large to rest.
  const snap = interpolate(frame, [0, 4], [1.08, 1], { extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.night, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: format === "landscape" ? 380 : 300,
          letterSpacing: "-0.045em",
          lineHeight: 1,
          color: COLORS.background,
          transform: `scale(${snap})`,
        }}
      >
        {word}
        <span style={{ color: COLORS.primary }}>.</span>
      </div>
    </AbsoluteFill>
  );
};
