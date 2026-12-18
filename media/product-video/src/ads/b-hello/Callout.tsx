import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../../brand";

/**
 * A floating source chip ("cited from the manual"), springing out at `at`
 * (scene-local seconds), with a dotted leader toward the point it explains.
 */
export const Callout: React.FC<{
  at: number;
  left: number;
  top: number;
  label: string;
  title: string;
  page: string;
  /** Leader end, relative to the chip's left-middle. */
  leader?: { dx: number; dy: number };
}> = ({ at, left, top, label, title, page, leader }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - Math.round(at * fps), fps, config: { damping: 12, stiffness: 160, mass: 0.7 } });
  const line = interpolate(frame - at * fps, [4, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bob = Math.sin((frame / fps) * 2.4) * 4;
  return (
    <div style={{ position: "absolute", left, top: top + bob, opacity: interpolate(p, [0, 0.2], [0, 1], { extrapolateRight: "clamp" }) }}>
      {leader && (
        <svg
          style={{ position: "absolute", left: Math.min(0, leader.dx), top: Math.min(0, leader.dy) + 44, overflow: "visible" }}
          width={Math.abs(leader.dx)}
          height={Math.abs(leader.dy)}
        >
          <line
            x1={leader.dx < 0 ? Math.abs(leader.dx) : 0}
            y1={leader.dy < 0 ? Math.abs(leader.dy) : 0}
            x2={(leader.dx < 0 ? Math.abs(leader.dx) : 0) + leader.dx * line}
            y2={(leader.dy < 0 ? Math.abs(leader.dy) : 0) + leader.dy * line}
            stroke={COLORS.primary}
            strokeWidth={4}
            strokeDasharray="2 10"
            strokeLinecap="round"
          />
          <circle cx={(leader.dx < 0 ? Math.abs(leader.dx) : 0) + leader.dx} cy={(leader.dy < 0 ? Math.abs(leader.dy) : 0) + leader.dy} r={8 * line} fill={COLORS.primary} />
        </svg>
      )}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          padding: "18px 26px 18px 20px",
          background: "#fff",
          borderRadius: 22,
          boxShadow: "0 30px 60px -24px rgba(40,20,0,0.45)",
          transform: `scale(${0.6 + 0.4 * p}) translateX(${(1 - p) * -30}px)`,
          transformOrigin: "0% 50%",
        }}
      >
        <svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={COLORS.primaryInk} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 5.5c2.5-1.2 5.5-1.2 10 1v13c-4.5-2.2-7.5-2.2-10-1z" />
          <path d="M22 5.5c-2.5-1.2-5.5-1.2-10 1v13c4.5-2.2 7.5-2.2 10-1z" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ fontFamily: FONTS.mono, fontSize: 18, letterSpacing: "0.12em", color: COLORS.inkMuted, textTransform: "uppercase" }}>{label}</div>
          <div style={{ fontFamily: FONTS.body, fontWeight: 600, fontSize: 30, color: COLORS.ink, display: "flex", alignItems: "center", gap: 14 }}>
            {title}
            <span
              style={{
                fontFamily: FONTS.mono,
                fontWeight: 500,
                fontSize: 22,
                color: COLORS.primaryInk,
                border: `2px solid ${COLORS.primary}`,
                padding: "2px 10px",
                borderRadius: 6,
              }}
            >
              {page}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
