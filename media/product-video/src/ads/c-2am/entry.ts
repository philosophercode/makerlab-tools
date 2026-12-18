// Ad C, "2 a.m.", its own Remotion entry:
//   npx remotion render src/ads/c-2am/entry.ts AdC out/ad-c-2am.mp4 --codec=h264 --crf=20 --audio-codec=aac
import { registerRoot } from "remotion";
import { Root } from "./Root";

registerRoot(Root);
