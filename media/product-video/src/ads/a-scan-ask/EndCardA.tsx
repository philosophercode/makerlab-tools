import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../../brand";
import { Background } from "../../components/Background";
import type { Format } from "../../layout";
import { FRAMES_PER_BEAT } from "./beats";

const WORDS = ["Scan", "Ask", "Fix", "Make"];

/** Lands on the drop: wordmark, then "MakerLAB AI", then the address, a beat apart. */
export const EndCardA: React.FC<{ format: Format }> = ({ format }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const landscape = format === "landscape";
  const at = (beat: number) => spring({ frame: frame - beat * FRAMES_PER_BEAT, fps, config: { damping: 16, stiffness: 170 } });
  const mark = at(0);
  const name = at(1);
  const url = at(2);
  const wordW = landscape ? 760 : 820;
  return (
    <AbsoluteFill>
      <Background />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: landscape ? 30 : 44 }}>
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
            transform: `scale(${1.12 - 0.12 * mark})`,
            opacity: interpolate(frame, [0, 2], [0, 1], { extrapolateRight: "clamp" }),
          }}
        />
        <div
          style={{
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: landscape ? 92 : 104,
            letterSpacing: "-0.02em",
            color: COLORS.ink,
            opacity: name,
            transform: `translateY(${(1 - name) * 26}px)`,
            display: "flex",
            alignItems: "center",
            gap: 24,
          }}
        >
          <span style={{ width: landscape ? 22 : 26, height: landscape ? 22 : 26, background: COLORS.primary, display: "inline-block" }} />
          MakerLAB AI
        </div>
        <div
          style={{
            marginTop: landscape ? 10 : 20,
            fontFamily: FONTS.mono,
            fontSize: landscape ? 34 : 40,
            letterSpacing: "0.03em",
            color: COLORS.ink,
            border: `2px solid ${COLORS.ink}`,
            padding: landscape ? "14px 28px" : "18px 32px",
            background: "rgba(255,255,255,0.55)",
            opacity: url,
            transform: `translateY(${(1 - url) * 18}px)`,
          }}
        >
          <span style={{ color: COLORS.primaryInk }}>→ </span>makerlab-ai.vercel.app
        </div>
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          bottom: landscape ? 54 : 140,
          width: "100%",
          display: "flex",
          flexDirection: landscape ? "row" : "column",
          justifyContent: "center",
          alignItems: "center",
          gap: landscape ? "0.9em" : "0.6em",
          fontFamily: FONTS.mono,
          fontSize: landscape ? 22 : 28,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: COLORS.inkMuted,
          opacity: interpolate(frame, [3 * FRAMES_PER_BEAT, 4 * FRAMES_PER_BEAT], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        <span style={{ display: "flex", gap: "0.9em" }}>
          {WORDS.map((w) => (
            <span key={w}>
              {w}
              <span style={{ color: COLORS.primary }}>.</span>
            </span>
          ))}
        </span>
        {landscape && <span style={{ color: COLORS.outline }}>·</span>}
        <span>The MakerLAB at Cornell Tech</span>
      </div>
    </AbsoluteFill>
  );
};
