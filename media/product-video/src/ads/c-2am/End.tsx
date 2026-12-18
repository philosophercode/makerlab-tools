import { AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../../brand";
import { BEAT } from "./timing";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

/** Wordmark, then the line, then the address, each on a beat. */
export const End: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const at = (s: number) => interpolate(t, [s, s + 1.0], [0, 1], { ...clamp, easing: easeOut });
  const mark = at(0);
  const line = at(BEAT * 0.5);
  const url = at(BEAT * 1.5);
  const settle = 1 + (1 - interpolate(t, [0, 4], [0, 1], clamp)) * 0.02;
  const wordW = 600;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", transform: `scale(${settle})` }}>
      <div
        style={{
          width: wordW,
          height: wordW * (79 / 475),
          backgroundColor: COLORS.ink,
          WebkitMaskImage: `url(${staticFile("brand/makerlab-wordmark.png")})`,
          maskImage: `url(${staticFile("brand/makerlab-wordmark.png")})`,
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          opacity: mark,
          filter: `blur(${(1 - mark) * 8}px)`,
          transform: `translateY(${(1 - mark) * 20}px)`,
        }}
      />
      <div
        style={{
          marginTop: 54,
          fontFamily: FONTS.display,
          fontWeight: 500,
          fontSize: 66,
          letterSpacing: "-0.02em",
          color: COLORS.ink,
          opacity: line,
          filter: `blur(${(1 - line) * 6}px)`,
          transform: `translateY(${(1 - line) * 18}px)`,
        }}
      >
        The lab that answers back<span style={{ color: COLORS.primary }}>.</span>
      </div>
      <div
        style={{
          marginTop: 40,
          fontFamily: FONTS.mono,
          fontSize: 30,
          letterSpacing: "0.04em",
          color: COLORS.inkMuted,
          opacity: url,
          transform: `translateY(${(1 - url) * 12}px)`,
        }}
      >
        makerlab-ai.vercel.app
      </div>
    </AbsoluteFill>
  );
};
