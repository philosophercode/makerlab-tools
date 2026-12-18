import { Freeze, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS } from "../../brand";
import { markBox } from "../../timeline";

/**
 * The machine's printed QR label (cropped from the real label preview in the
 * hook-qr take), popping up with a viewfinder and a scan line sweeping it.
 */
export const QrCard: React.FC<{ left: number; top: number; size: number; tilt: number }> = ({ left, top, size, tilt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const box = markBox("hook-qr", "label")!;
  const k = size / box.width;
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 150, mass: 0.8 } });
  const scan = interpolate(frame, [8, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = interpolate(frame, [30, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bob = Math.sin((frame / fps) * 2.2 + 2) * 5;
  const pad = size * 0.11;
  const corner = size * 0.16;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top: top + bob,
        width: size,
        height: size,
        transform: `scale(${0.4 + 0.6 * pop}) rotate(${tilt + (1 - pop) * -20}deg)`,
        opacity: interpolate(pop, [0, 0.2], [0, 1], { extrapolateRight: "clamp" }),
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 18,
          overflow: "hidden",
          background: "#fff",
          boxShadow: "0 40px 70px -30px rgba(40,15,0,0.55), 0 12px 24px -12px rgba(40,15,0,0.35)",
        }}
      >
        <Freeze frame={190}>
          <OffthreadVideo
            src={staticFile("footage/hook-qr.mp4")}
            muted
            style={{ position: "absolute", left: -box.x * k, top: -box.y * k, width: 1440 * k, height: 900 * k, maxWidth: "none" }}
          />
        </Freeze>
        {/* Scan line. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: `${scan * 100}%`,
            height: 4,
            background: COLORS.primary,
            boxShadow: `0 0 18px 6px rgba(255,107,53,0.45)`,
            opacity: scan > 0 && scan < 1 ? 1 : 0,
          }}
        />
      </div>
      {/* Viewfinder corners, which snap tight when the scan lands. */}
      {[0, 1, 2, 3].map((i) => {
        const g = -pad * (1 - done * 0.45);
        const pos: React.CSSProperties = {
          left: i % 2 ? undefined : g,
          right: i % 2 ? g : undefined,
          top: i < 2 ? g : undefined,
          bottom: i < 2 ? undefined : g,
        };
        const b = `6px solid ${done > 0.5 ? COLORS.ink : "#fff"}`;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: corner,
              height: corner,
              ...pos,
              borderTop: i < 2 ? b : undefined,
              borderBottom: i < 2 ? undefined : b,
              borderLeft: i % 2 ? undefined : b,
              borderRight: i % 2 ? b : undefined,
              borderRadius: 6,
              opacity: pop,
            }}
          />
        );
      })}
    </div>
  );
};
