import { spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../../brand";
import { Bubble } from "./Bubble";

/**
 * Wordmark, "MakerLAB AI", the tagline as a final chat bubble (timed to the
 * voice), and the address. `vo` is when the line starts; "Every machine…"
 * begins `split` seconds into it.
 */
export const EndCardB: React.FC<{ vo: number; split: number; dur: number }> = ({ vo, split, dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (s: number) => spring({ frame: frame - Math.round(s * fps), fps, config: { damping: 15, stiffness: 130 } });
  const mark = at(0.1);
  const name = at(vo - 0.05);
  const url = at(vo + split + 0.9);
  const wordW = 520;
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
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
          transform: `translateY(${(1 - mark) * 30}px)`,
        }}
      />
      <div
        style={{
          marginTop: 30,
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: 92,
          letterSpacing: "-0.02em",
          color: COLORS.ink,
          display: "flex",
          alignItems: "center",
          gap: 24,
          opacity: name,
          transform: `translateY(${(1 - name) * 24}px)`,
        }}
      >
        <span style={{ width: 22, height: 22, background: COLORS.primary, display: "inline-block" }} />
        MakerLAB AI
      </div>
      <div style={{ position: "relative", width: 1500, height: 150, marginTop: 34 }}>
        <Bubble
          text="Every machine has answers."
          at={vo + split}
          dur={dur - split}
          left={0}
          top={0}
          maxWidth={1500}
          size={84}
          tail="down"
          look={{ bg: COLORS.ink, ink: COLORS.background, accent: COLORS.primary, kicker: COLORS.inkMuted }}
          accent={["answers."]}
        />
      </div>
      <div
        style={{
          marginTop: 30,
          fontFamily: FONTS.mono,
          fontSize: 32,
          letterSpacing: "0.04em",
          color: COLORS.ink,
          border: `2px solid ${COLORS.ink}`,
          padding: "14px 28px",
          opacity: url,
          transform: `translateY(${(1 - url) * 16}px)`,
        }}
      >
        makerlab-ai.vercel.app
      </div>
    </div>
  );
};
