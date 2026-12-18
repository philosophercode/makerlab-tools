// npx remotion render src/ads/b-hello/entry.ts AdB out/ad-b-hello.mp4 --codec=h264 --crf=20 --audio-codec=aac
import { registerRoot } from "remotion";
import { RootB } from "./Root";

registerRoot(RootB);
