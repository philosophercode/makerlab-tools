import { Composition } from "remotion";
import { Ad } from "./Ad";
import { FPS, TOTAL_FRAMES } from "./timing";

export const Root: React.FC = () => (
  <Composition id="AdC" component={Ad} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} />
);
