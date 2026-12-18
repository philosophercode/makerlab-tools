import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";

/**
 * A flat colour field that wipes on as a growing circle from (x, y), with a
 * faint top-light so it reads as a surface rather than a fill.
 */
export const Field: React.FC<{ color: string; x: number; y: number; reveal?: number; children: React.ReactNode }> = ({
  color,
  x,
  y,
  reveal = 12,
  children,
}) => {
  const frame = useCurrentFrame();
  const r = reveal <= 0 ? 2400 : interpolate(frame, [0, reveal], [0, 2400], { extrapolateRight: "clamp", easing: Easing.bezier(0.55, 0, 0.3, 1) });
  return (
    <AbsoluteFill style={{ clipPath: `circle(${r}px at ${x}px ${y}px)` }}>
      <AbsoluteFill style={{ background: color }} />
      <AbsoluteFill style={{ background: "radial-gradient(120% 90% at 50% 0%, rgba(255,255,255,0.14), rgba(255,255,255,0) 60%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(140% 100% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.10) 100%)" }} />
      {children}
    </AbsoluteFill>
  );
};
