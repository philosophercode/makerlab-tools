import { Composition } from "remotion";
import { SIZE } from "../../layout";
import { AdA } from "./AdA";
import { beats, FPS, TOTAL_BEATS } from "./beats";

export const Root: React.FC = () => (
  <>
    <Composition
      id="AdA"
      component={AdA}
      defaultProps={{ format: "landscape" as const }}
      durationInFrames={beats(TOTAL_BEATS)}
      fps={FPS}
      width={SIZE.landscape.width}
      height={SIZE.landscape.height}
    />
    <Composition
      id="AdAVertical"
      component={AdA}
      defaultProps={{ format: "portrait" as const }}
      durationInFrames={beats(TOTAL_BEATS)}
      fps={FPS}
      width={SIZE.portrait.width}
      height={SIZE.portrait.height}
    />
  </>
);
