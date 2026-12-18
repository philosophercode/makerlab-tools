import { Composition } from "remotion";
import { AdB } from "./AdB";
import { FPS, TOTAL_FRAMES } from "./timing";

/** Ad B, "Hello, machine.": its own root, separate from the 60-second cut. */
export const RootB: React.FC = () => <Composition id="AdB" component={AdB} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} />;
