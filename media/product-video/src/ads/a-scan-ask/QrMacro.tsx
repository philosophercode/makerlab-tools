import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { COLORS } from "../../brand";
import { SIZE, type Format } from "../../layout";
import { timeline } from "../../timeline";

/** The printed label's QR code in the hook-qr clip, in page px (measured off the 2× frame). */
const QR = { x: 1159, y: 481, width: 117, height: 119 };
const LABEL_CENTRE = { x: 1218, y: 560 };
const SOURCE_FROM = 3.6; // the label preview has switched to the X1 Carbon by now

/**
 * A full-bleed macro of a machine's QR label, with a camera viewfinder that
 * snaps onto the code and a flash on the beat as it "scans".
 */
export const QrMacro: React.FC<{ format: Format; beat: number }> = ({ format, beat }) => {
  const frame = useCurrentFrame();
  const stage = SIZE[format];
  const viewport = timeline("hook-qr").viewport;
  // Page px shown: 330 tall in 16:9, 300 wide in 9:16.
  const k = format === "landscape" ? stage.height / 330 : stage.width / 300;
  const push = interpolate(frame, [0, beat * 2], [1, 1.07], { extrapolateRight: "clamp" });
  const s = k * push;
  const left = stage.width / 2 - LABEL_CENTRE.x * s;
  const top = stage.height / 2 - LABEL_CENTRE.y * s;

  const snap = interpolate(frame, [0, 6], [1.35, 1], { extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  const flash = interpolate(frame, [beat, beat + 1, beat + 8], [0, 0.75, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const locked = frame >= beat;

  const pad = 5;
  const box = {
    x: left + (QR.x - pad) * s,
    y: top + (QR.y - pad) * s,
    w: (QR.width + pad * 2) * s,
    h: (QR.height + pad * 2) * s,
  };
  const arm = box.w * 0.2;
  const stroke = 12;
  const colour = locked ? COLORS.primary : COLORS.background;
  const corner = (cx: number, cy: number, dx: number, dy: number) => (
    <path
      d={`M ${cx} ${cy + dy * arm} L ${cx} ${cy} L ${cx + dx * arm} ${cy}`}
      fill="none"
      stroke={colour}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.surfaceLow, overflow: "hidden" }}>
      <OffthreadVideo
        src={staticFile("footage/hook-qr.mp4")}
        trimBefore={Math.round(SOURCE_FROM * 30)}
        muted
        style={{ position: "absolute", left, top, width: viewport.width * s, height: viewport.height * s, maxWidth: "none" }}
      />
      {/* A soft vignette, as through a phone camera. */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(15,15,15,0.35) 100%)" }} />
      <svg
        width={stage.width}
        height={stage.height}
        style={{
          position: "absolute",
          inset: 0,
          transform: `scale(${snap})`,
          transformOrigin: `${box.x + box.w / 2}px ${box.y + box.h / 2}px`,
          filter: "drop-shadow(0 4px 14px rgba(0,0,0,0.35))",
        }}
      >
        {corner(box.x, box.y, 1, 1)}
        {corner(box.x + box.w, box.y, -1, 1)}
        {corner(box.x, box.y + box.h, 1, -1)}
        {corner(box.x + box.w, box.y + box.h, -1, -1)}
      </svg>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: flash }} />
    </AbsoluteFill>
  );
};
