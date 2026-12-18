import { AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DeviceFrame, statusBarHeight } from "../../components/DeviceFrame";
import { Overlays } from "../../components/Overlays";
import type { Highlight, Segment, Shot } from "../../edit";
import { barHeight, type DeviceLayout } from "../../layout";
import { timeline, toSource } from "../../timeline";

/**
 * From device-local second `at`, glide over `dur` to scale `s`, bringing page
 * point (x, y) (CSS px of the recording) to stage point (tx, ty).
 */
export type Zoom = { at: number; dur: number; s: number; x: number; y: number; tx: number; ty: number };

export type DeviceSpec = {
  clip: string;
  device: "phone" | "desktop";
  path?: string;
  segments: Segment[];
  /** Centre of the device on the 1920×1080 stage, and the screen's height. */
  cx: number;
  cy: number;
  screenHeight: number;
  /** Resting tilt in degrees. */
  ry: number;
  rx?: number;
  /** Where it flies in from. */
  from: "below" | "left" | "right";
  zooms?: Zoom[];
  highlights?: Highlight[];
};

const ease = Easing.bezier(0.65, 0, 0.35, 1);

/**
 * Real footage in a phone or browser window, floating on a colour field:
 * it springs in tilted, settles to a slight 3D angle and bobs gently, and
 * can glide toward the camera onto a detail (zoom keyframes).
 */
export const FloatingDevice: React.FC<{ spec: DeviceSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tl = timeline(spec.clip);
  const aspect = tl.viewport.height / tl.viewport.width;
  const height = spec.screenHeight;
  const width = height / aspect;
  const extraTop = spec.device === "phone" ? statusBarHeight(height) : barHeight("landscape");
  const layout: DeviceLayout = {
    screen: { left: spec.cx - width / 2, top: spec.cy - (height + extraTop) / 2 + extraTop, width, height },
    k: width / tl.viewport.width,
  };
  const local = frame / fps;
  const source = toSource(spec.segments, local);

  // Entrance: a springy arrival with extra tilt that settles.
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 110, mass: 0.9 } });
  const off = 1 - enter;
  const dx = spec.from === "left" ? -1300 * off : spec.from === "right" ? 1300 * off : 0;
  const dy = spec.from === "below" ? 900 * off : 0;
  const ry = spec.ry + (spec.from === "left" ? 35 : spec.from === "right" ? -35 : 0) * off;
  const rx = (spec.rx ?? 0) + (spec.from === "below" ? 22 : 0) * off;
  // Idle float.
  const bob = Math.sin(local * 1.9) * 7;
  const sway = Math.sin(local * 1.3 + 1) * 1.4;

  // Zoom toward the camera.
  let z = { s: 1, fx: spec.cx, fy: spec.cy, tx: spec.cx, ty: spec.cy };
  for (const m of spec.zooms ?? []) {
    if (local <= m.at) break;
    const p = ease(Math.min(1, (local - m.at) / Math.max(0.001, m.dur)));
    const fx = layout.screen.left + m.x * layout.k;
    const fy = layout.screen.top + m.y * layout.k;
    z = {
      s: z.s + (m.s - z.s) * p,
      fx: z.fx + (fx - z.fx) * p,
      fy: z.fy + (fy - z.fy) * p,
      tx: z.tx + (m.tx - z.tx) * p,
      ty: z.ty + (m.ty - z.ty) * p,
    };
  }
  const zoomT = `translate(${z.tx - z.fx * z.s}px, ${z.ty - z.fy * z.s}px) scale(${z.s})`;
  // Lean in less while zoomed, so detail reads square-on.
  const flatten = interpolate(z.s, [1, 1.6], [1, 0.45], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const shot: Shot = {
    clip: spec.clip,
    device: spec.device,
    path: spec.path,
    segments: spec.segments,
    camera: [{ at: 0, s: 1 }],
    highlights: spec.highlights,
    cursor: true,
  };

  let start = 0;
  let acc = 0;
  const pieces = spec.segments.map((seg, i) => {
    acc += (seg.to - seg.from) / seg.rate;
    const end = Math.round(acc * fps);
    const piece = (
      <Sequence key={i} from={start} durationInFrames={Math.max(1, end - start)} layout="none">
        <OffthreadVideo
          src={staticFile(`footage/${spec.clip}.mp4`)}
          trimBefore={Math.round(seg.from * 30)}
          playbackRate={seg.rate}
          muted
          style={{ width, height, display: "block" }}
        />
      </Sequence>
    );
    start = end;
    return piece;
  });
  // Hold the last frame while the next scene wipes over.
  const last = spec.segments[spec.segments.length - 1];
  pieces.push(
    <Sequence key="hold" from={start} layout="none">
      <Freeze frame={0}>
        <OffthreadVideo src={staticFile(`footage/${spec.clip}.mp4`)} trimBefore={Math.round(last.to * 30) - 1} muted style={{ width, height, display: "block" }} />
      </Freeze>
    </Sequence>
  );

  const shadowW = width * (spec.device === "phone" ? 1.1 : 0.9);
  const floorY = layout.screen.top + height + 40;
  return (
    <AbsoluteFill style={{ transform: zoomT, transformOrigin: "0 0" }}>
      {/* A soft contact shadow on the field, under the floating device. */}
      <div
        style={{
          position: "absolute",
          left: spec.cx - shadowW / 2 + dx * 0.9,
          top: floorY + dy * 0.3,
          width: shadowW,
          height: 70,
          borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(20,10,0,0.32), rgba(20,10,0,0))",
          filter: "blur(10px)",
          opacity: enter * (0.85 - bob / 60),
          transform: `scaleX(${1 - bob / 300})`,
        }}
      />
      <AbsoluteFill style={{ perspective: 2600, perspectiveOrigin: `${spec.cx}px ${spec.cy}px` }}>
        <AbsoluteFill
          style={{
            transform: `translate(${dx}px, ${dy + bob}px) rotateY(${(ry + sway) * flatten}deg) rotateX(${rx * flatten}deg)`,
            transformOrigin: `${spec.cx}px ${spec.cy}px`,
          }}
        >
          <DeviceFrame device={spec.device} layout={layout} format="landscape" path={spec.path}>
            {pieces}
          </DeviceFrame>
          <Overlays shot={shot} layout={layout} source={source} scale={z.s} />
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
