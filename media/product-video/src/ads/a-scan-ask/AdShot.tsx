import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { cameraAt, cameraTransform } from "../../camera";
import { DeviceFrame, statusBarHeight } from "../../components/DeviceFrame";
import { Overlays } from "../../components/Overlays";
import type { Shot } from "../../edit";
import { barHeight, deviceLayout, SIZE, zoomFor, type Format } from "../../layout";
import { timeline, toSource } from "../../timeline";

/**
 * One recorded clip in its device, cut into speed-ramped segments, with the
 * camera and taps on top. Like the product video's ShotView, but for the ad:
 * a hard cut in (no settle) and no speed badge.
 */
export const AdShot: React.FC<{ shot: Shot; format: Format; hasSide?: boolean }> = ({ shot, format, hasSide = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stage = SIZE[format];
  const layout = deviceLayout(format, shot.device, timeline(shot.clip).viewport, hasSide);
  const local = frame / fps;
  const source = toSource(shot.segments, local);
  const { left, top, width, height } = layout.screen;

  const extraTop = shot.device === "desktop" ? barHeight(format) : shot.device === "phone" ? statusBarHeight(height) : 0;
  const bounds = { left, top: top - extraTop, width, height: height + extraTop };
  const anchor = { x: left + width / 2, y: top - extraTop / 2 + height / 2 };
  const cam = cameraAt(shot.camera, shot.segments, layout, anchor, (z: number) => zoomFor(format, shot.device, z), local);

  let start = 0;
  let acc = 0;
  const pieces = shot.segments.map((seg, i) => {
    acc += (seg.to - seg.from) / seg.rate;
    const end = Math.round(acc * fps);
    const piece = (
      <Sequence key={i} from={start} durationInFrames={Math.max(1, end - start)} layout="none">
        <OffthreadVideo
          src={staticFile(`footage/${shot.clip}.mp4`)}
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

  return (
    <AbsoluteFill style={{ transform: cameraTransform(cam, anchor, bounds, stage), transformOrigin: "0 0" }}>
      <DeviceFrame device={shot.device} layout={layout} format={format} path={shot.path}>
        {pieces}
      </DeviceFrame>
      <Overlays shot={shot} layout={layout} source={source} scale={cam.s} />
    </AbsoluteFill>
  );
};
