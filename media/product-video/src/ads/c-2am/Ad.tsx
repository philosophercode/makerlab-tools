import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { COLORS, loadFonts } from "../../brand";
import { End } from "./End";
import { Phone } from "./Phone";
import { QrScan } from "./QrScan";
import { Sky } from "./Sky";
import { CUE, f } from "./timing";
import { OwnAI, Staff, Wall } from "./Tour";
import { Line } from "./Type";

const NIGHT_INK = "#f2efe9";
const STOP = CUE.staff - CUE.wall; // each tour stop, 3 beats
const OVERLAP = 0.1;

/**
 * Ad C, "2 a.m.": a quiet night, a failed print, an empty lab; the phone
 * answers from the manual; day breaks; a short tour; the end card.
 * Every time comes from the cue sheet the score is built from (timing.ts).
 */
export const Ad: React.FC = () => {
  loadFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.night }}>
      <Sky />

      <Line text="2:07 a.m." from={CUE.time} to={CUE.failed - 0.15} color={NIGHT_INK} />
      <Line text="The print failed." from={CUE.failed} to={CUE.nobody - 0.15} color={NIGHT_INK} />
      <Line text="Nobody’s in the lab." from={CUE.nobody} to={CUE.qr - 0.05} color={NIGHT_INK} />

      <Sequence from={f(CUE.qr)} durationInFrames={f(CUE.phone - CUE.qr + 0.6)}>
        <QrScan scanAt={CUE.scan - CUE.qr} leaveAt={CUE.phone - CUE.qr - 0.5} />
      </Sequence>

      <Sequence from={f(CUE.phone)} durationInFrames={f(CUE.fixed - CUE.phone)}>
        <Phone leaveAt={CUE.fixed - CUE.phone - 0.7} />
      </Sequence>

      {/* White in "difference": it reads light on the night and turns to ink as day blooms past it. */}
      <Line text="Fixed." from={CUE.fixed} to={CUE.wall - 0.1} color="#ffffff" size={112} weight={600} blend="difference" />

      <Sequence from={f(CUE.wall)} durationInFrames={f(STOP + OVERLAP)}>
        <Wall length={STOP} />
      </Sequence>
      <Sequence from={f(CUE.staff)} durationInFrames={f(STOP + OVERLAP)}>
        <Staff length={STOP} />
      </Sequence>
      <Sequence from={f(CUE.ai)} durationInFrames={f(STOP + OVERLAP)}>
        <OwnAI length={STOP} />
      </Sequence>

      <Sequence from={f(CUE.end)}>
        <End />
      </Sequence>

      <Audio src={staticFile("ads/c/music.wav")} />
    </AbsoluteFill>
  );
};
