import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../../brand";
import { statusBarHeight } from "../../components/DeviceFrame";
import { QuietShot } from "./QuietShot";
import { PHONE } from "./shots";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * The phone in the dark: the screen glows on, the question is asked, and the
 * camera pushes slowly into the cited manual page. It dims away at `leaveAt`.
 */
export const Phone: React.FC<{ leaveAt: number }> = ({ leaveAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const on = interpolate(t, [0, 0.9], [0, 1], { ...clamp, easing: Easing.bezier(0.2, 0, 0, 1) });
  const leave = interpolate(t, [leaveAt, leaveAt + 0.6], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  // Subtle parallax: the phone floats against the still room.
  const float = Math.sin(t * 0.9) * 5;
  return (
    <AbsoluteFill
      style={{
        opacity: interpolate(t, [0.05, 0.5], [0, 1], clamp) * (1 - leave),
        filter: `brightness(${0.08 + 0.92 * on})${leave > 0 ? ` blur(${leave * 8}px)` : ""}`,
        transform: `translateY(${(1 - on) * 30 + float}px) scale(${0.97 + 0.03 * on - leave * 0.04})`,
      }}
    >
      <QuietShot shot={PHONE}>
        {(layout) => {
          // It is 2:07 in the story, not the 9:41 the frame draws.
          const { left, top, width, height } = layout.screen;
          const sb = statusBarHeight(height);
          const fs = sb * 0.36;
          return (
            <div
              style={{
                position: "absolute",
                left: left + width * 0.09 - 6,
                top: top - sb + sb * 0.18,
                width: fs * 2.6,
                height: sb * 0.64,
                background: COLORS.background,
                display: "flex",
                alignItems: "center",
                paddingLeft: 6,
                fontFamily: FONTS.body,
                fontWeight: 600,
                fontSize: fs,
                color: COLORS.ink,
              }}
            >
              2:07
            </div>
          );
        }}
      </QuietShot>
    </AbsoluteFill>
  );
};
