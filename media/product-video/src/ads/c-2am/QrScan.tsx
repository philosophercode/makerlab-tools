import { AbsoluteFill, Easing, interpolate, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS } from "../../brand";

// The printed label in hook-qr (page CSS px of its 1440×900 viewport), and the
// QR code inside it, cropped and drawn at 2× (the footage's own resolution).
const CROP = { x: 1088, y: 431, size: 260 };
const K = 2.5;
const CODE = { x: 70 * K, y: 47 * K, w: 120 * K, h: 122 * K };
const SIDE = CROP.size * K;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);

/**
 * The machine's QR label, caught in a phone's light in the dark: it fades up,
 * a scan line passes, the corners lock on (CUE.scan), and the label falls
 * away into the phone.
 */
export const QrScan: React.FC<{ scanAt: number; leaveAt: number }> = ({ scanAt, leaveAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const light = interpolate(t, [0, 0.7], [0, 1], { ...clamp, easing: ease });
  const sweep = interpolate(t, [0.15, scanAt], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const lock = interpolate(t, [scanAt - 0.08, scanAt + 0.12], [0, 1], clamp);
  const leave = interpolate(t, [leaveAt, leaveAt + 0.55], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const push = 1 + t * 0.025 + leave * 0.5;
  const inset = interpolate(lock, [0, 1], [26, 12]);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          position: "relative",
          width: SIDE,
          height: SIDE,
          borderRadius: 10,
          overflow: "hidden",
          opacity: light * (1 - leave),
          transform: `scale(${push}) rotate(${-1.2 + t * 0.4}deg)`,
          filter: `brightness(${0.35 + 0.65 * light}) blur(${leave * 10}px)`,
          boxShadow: "0 40px 120px rgba(0,0,0,0.6)",
        }}
      >
        <OffthreadVideo
          src={staticFile("footage/hook-qr.mp4")}
          trimBefore={Math.round(5.2 * 30)}
          muted
          style={{ position: "absolute", left: -CROP.x * K, top: -CROP.y * K, width: 1440 * K, height: 900 * K, maxWidth: "none" }}
        />
        {/* The phone's light: bright in the middle, falling off to the room. */}
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 48% 44%, transparent 30%, rgba(15,15,15,0.55) 85%)" }} />
        {/* Scan line */}
        <div
          style={{
            position: "absolute",
            left: CODE.x - 10,
            width: CODE.w + 20,
            top: CODE.y + sweep * CODE.h,
            height: 3,
            background: COLORS.primary,
            boxShadow: `0 0 18px 4px rgba(255,107,53,0.55)`,
            opacity: (1 - lock) * (sweep > 0 ? 0.9 : 0),
          }}
        />
        {/* Corners that lock on */}
        {[0, 1, 2, 3].map((i) => {
          const right = i % 2 === 1;
          const bottom = i >= 2;
          const len = 34;
          const w = 5;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: right ? CODE.x + CODE.w + inset - len : CODE.x - inset,
                top: bottom ? CODE.y + CODE.h + inset - len : CODE.y - inset,
                width: len,
                height: len,
                borderColor: lock > 0.5 ? COLORS.primary : COLORS.ink,
                borderStyle: "solid",
                borderWidth: 0,
                borderTopWidth: bottom ? 0 : w,
                borderBottomWidth: bottom ? w : 0,
                borderLeftWidth: right ? 0 : w,
                borderRightWidth: right ? w : 0,
                borderRadius: 6,
                opacity: interpolate(t, [0.1, 0.4], [0, 1], clamp),
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
