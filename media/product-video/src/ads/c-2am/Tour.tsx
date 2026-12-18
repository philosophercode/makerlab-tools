import { AbsoluteFill, Easing, interpolate, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../../brand";
import { QuietShot } from "./QuietShot";
import { MCP, STAFF } from "./shots";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const SCALE = 0.7;
const W = 1920 * SCALE;
const H = 1080 * SCALE;
const CARD_Y = 610; // the card's centre

/**
 * One stop on the tour: a line of type over a window onto the app. The type
 * and the card move at different speeds (parallax); the card leaves just before the
 * next one arrives. `children` are drawn in 1920×1080 stage pixels.
 */
const Stop: React.FC<{ line: string; length: number; wall?: boolean; children: React.ReactNode }> = ({ line, length, wall, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const a = interpolate(t, [0.05, 0.85], [0, 1], { ...clamp, easing: easeOut });
  // Out before the next stop arrives: a breath of paper between, no double exposure.
  const b = interpolate(t, [length - 0.4, length - 0.02], [1, 0], { ...clamp, easing: Easing.in(Easing.quad) });
  const textA = interpolate(t, [0.15, 0.95], [0, 1], { ...clamp, easing: easeOut });
  const drift = t * -8;
  const bezel = wall ? 16 : 0;
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 128,
          textAlign: "center",
          fontFamily: FONTS.display,
          fontWeight: 600,
          fontSize: 64,
          letterSpacing: "-0.02em",
          color: COLORS.ink,
          opacity: textA * b,
          transform: `translateY(${(1 - textA) * 22 + (1 - b) * -14 + drift * 0.5}px)`,
          filter: `blur(${(1 - textA) * 6}px)`,
        }}
      >
        {line}
      </div>
      <div
        style={{
          position: "absolute",
          left: 960 - W / 2 - bezel,
          top: CARD_Y - H / 2 - bezel,
          width: W + bezel * 2,
          height: H + bezel * 2,
          padding: bezel,
          borderRadius: wall ? 18 : 22,
          background: wall ? "#0b0b0b" : COLORS.background,
          boxShadow: wall
            ? "0 60px 110px -40px rgba(40,25,10,0.55), inset 0 0 0 2px #2b2b2b"
            : "0 50px 100px -36px rgba(40,25,10,0.42), 0 0 0 1px rgba(23,23,23,0.1)",
          overflow: "hidden",
          opacity: a * b,
          transform: `translateY(${(1 - a) * 60 + (1 - b) * -30 + drift}px) scale(${0.985 + 0.015 * a - (1 - b) * 0.02})`,
        }}
      >
        <div style={{ position: "relative", width: W, height: H, overflow: "hidden", borderRadius: wall ? 4 : 0 }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${SCALE})`, transformOrigin: "0 0" }}>
            {children}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** The lab's wall screen, with a slow push. */
export const Wall: React.FC<{ length: number }> = ({ length }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const push = 1 + (frame / fps) * 0.018;
  return (
    <Stop line="On the wall." length={length} wall>
      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: "50% 45%" }}>
        <OffthreadVideo src={staticFile("footage/kiosk.mp4")} trimBefore={15} muted style={{ width: 1920, height: 1080 }} />
      </AbsoluteFill>
    </Stop>
  );
};

export const Staff: React.FC<{ length: number }> = ({ length }) => (
  <Stop line="For the staff." length={length}>
    <QuietShot shot={STAFF} />
  </Stop>
);

export const OwnAI: React.FC<{ length: number }> = ({ length }) => (
  <Stop line="In your own AI." length={length}>
    <QuietShot shot={MCP} />
  </Stop>
);
