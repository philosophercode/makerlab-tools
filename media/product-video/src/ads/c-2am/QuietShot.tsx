import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { cameraAt, cameraTransform } from "../../camera";
import { DeviceFrame, statusBarHeight } from "../../components/DeviceFrame";
import { Overlays } from "../../components/Overlays";
import type { Shot } from "../../edit";
import { barHeight, deviceLayout, SIZE, type DeviceLayout } from "../../layout";
import { timeline, toSource } from "../../timeline";

/**
 * ShotView without the explainer furniture (speed pills, badges, the cut
 * settle): one clip in its device, with the camera, taps and focus rings.
 * `children` render inside the camera, in stage pixels, given the layout.
 */
export const QuietShot: React.FC<{ shot: Shot; children?: (layout: DeviceLayout) => React.ReactNode }> = ({ shot, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stage = SIZE.landscape;
  const tl = timeline(shot.clip);
  const layout = deviceLayout("landscape", shot.device, tl.viewport, false);
  const local = frame / fps;
  const source = toSource(shot.segments, local);
  const { left, top, width, height } = layout.screen;

  const extraTop = shot.device === "desktop" ? barHeight("landscape") : shot.device === "phone" ? statusBarHeight(height) : 0;
  const bounds = { left, top: top - extraTop, width, height: height + extraTop };
  const anchor = { x: left + width / 2, y: top - extraTop / 2 + height / 2 };
  const cam = cameraAt(shot.camera, shot.segments, layout, anchor, (z) => z, local);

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
      <DeviceFrame device={shot.device} layout={layout} format="landscape" path={shot.path}>
        {pieces}
      </DeviceFrame>
      <Overlays shot={shot} layout={layout} source={source} scale={cam.s} />
      {children?.(layout)}
    </AbsoluteFill>
  );
};
