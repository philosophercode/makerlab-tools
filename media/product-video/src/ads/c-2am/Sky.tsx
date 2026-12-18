import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS } from "../../brand";
import { CUE } from "./timing";

const BLOOM = 1.7; // seconds for day to reach the frame's corners
const ease = Easing.bezier(0.45, 0, 0.2, 1);

/** How far the warm light has spread: radius in px from the centre. */
export function bloomRadius(t: number) {
  return interpolate(t, [CUE.warm, CUE.warm + BLOOM], [0, 1250], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
}

/**
 * The room. Night (#0f0f0f) with a vignette and, while the phone is on, a
 * faint warm spill; then day blooms out from the centre to the brand paper,
 * with the site's dot grid settling in behind the tour.
 */
export const Sky: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const r = bloomRadius(t);
  const spill = interpolate(t, [CUE.phone - 0.2, CUE.phone + 1.2, CUE.fixed - 0.4, CUE.fixed + 0.6], [0, 1, 1, 0.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const grid = interpolate(t, [CUE.warm + BLOOM, CUE.wall + 0.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const drift = Math.sin(frame / 110) * 40;
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.night }}>
      <AbsoluteFill
        style={{
          opacity: spill,
          background: `radial-gradient(700px 520px at 50% 54%, rgba(255,107,53,0.13), rgba(255,140,90,0.04) 55%, transparent 75%)`,
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(1400px 900px at 50% 50%, transparent 40%, rgba(0,0,0,0.55) 100%)" }} />
      {r > 0 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, ${COLORS.background} 0px, ${COLORS.background} ${r}px, rgba(255,200,160,0.92) ${r + 70}px, rgba(255,128,70,0.5) ${r + 220}px, rgba(255,107,53,0.12) ${r + 420}px, rgba(15,15,15,0) ${r + 620}px)`,
          }}
        />
      )}
      <AbsoluteFill
        style={{
          opacity: grid,
          background: `radial-gradient(900px 700px at ${28 + drift / 20}% ${18}%, rgba(255,107,53,0.14), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: grid * 0.8,
          backgroundImage: "radial-gradient(rgba(23,23,23,0.075) 1.4px, transparent 1.6px)",
          backgroundSize: "28px 28px",
          backgroundPosition: `${(frame * 0.12) % 28}px 0px`,
        }}
      />
    </AbsoluteFill>
  );
};
