import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { loadFonts } from "../../brand";
import { Background } from "../../components/Background";
import type { Format } from "../../layout";
import { AdShot } from "./AdShot";
import { beats, CUES, FRAMES_PER_BEAT, TOTAL_BEATS } from "./beats";
import { Caption } from "./Caption";
import { EndCardA } from "./EndCardA";
import { QrMacro } from "./QrMacro";
import { APPROVE, ARRIVAL, ASK, FIX, KIOSK, MAKE, MCP, forFormat, type AdShotDef } from "./shots";
import { SideWord } from "./SideWord";
import { WordCard } from "./WordCard";

loadFonts();

/**
 * "Scan. Ask. Fix. Make." — a 20-second, music-only spot. Hard cuts on the
 * beat: a huge word on black, then the real app doing it, then a three-shot
 * montage and the end card on the drop.
 */
export const AdA: React.FC<{ format: Format }> = ({ format }) => {
  const at = (from: number, to: number, child: React.ReactNode) => (
    <Sequence from={beats(from)} durationInFrames={beats(to - from)}>
      {child}
    </Sequence>
  );
  return (
    <AbsoluteFill style={{ backgroundColor: "#0f0f0f" }}>
      {at(CUES.scanWord, CUES.qr, <WordCard word="Scan" format={format} />)}
      {at(CUES.qr, CUES.arrival, <QrMacro format={format} beat={FRAMES_PER_BEAT} />)}
      {at(CUES.arrival, CUES.askWord, <PhoneScene shot={ARRIVAL} word="Scan" line="Every machine has a code." format={format} />)}

      {at(CUES.askWord, CUES.ask, <WordCard word="Ask" format={format} />)}
      {at(CUES.ask, CUES.fixWord, <PhoneScene shot={ASK} word="Ask" line="Answers cite the manual, page and all." format={format} />)}

      {at(CUES.fixWord, CUES.fix, <WordCard word="Fix" format={format} />)}
      {at(CUES.fix, CUES.makeWord, <PhoneScene shot={FIX} word="Fix" line="Report a problem in one sentence." format={format} />)}

      {at(CUES.makeWord, CUES.make, <WordCard word="Make" format={format} />)}
      {at(CUES.make, CUES.montage, <FullScene shot={MAKE} caption="Plan a build across the lab." format={format} />)}

      {at(CUES.montage, CUES.approve, <FullScene shot={KIOSK} caption="On the lab screen." format={format} dark />)}
      {at(CUES.approve, CUES.mcp, <FullScene shot={APPROVE} caption="Staff approve." format={format} />)}
      {at(CUES.mcp, CUES.end, <FullScene shot={MCP} caption="In your own AI, over MCP." format={format} />)}

      {at(CUES.end, TOTAL_BEATS, <EndCardA format={format} />)}
      <Audio src={staticFile("ads/a/music.wav")} />
    </AbsoluteFill>
  );
};

/** 9:16: the phone is seen through a window below the word, shifted down so it sits under it. */
const PORTRAIT_WINDOW_TOP = 470;
const PORTRAIT_PHONE_DROP = 230;

/** A phone beside its word (16:9), or under it (9:16). */
const PhoneScene: React.FC<{ shot: AdShotDef; word: string; line: string; format: Format }> = ({ shot, word, line, format }) => (
  <AbsoluteFill>
    <Background />
    {format === "landscape" ? (
      <AdShot shot={shot} format={format} hasSide />
    ) : (
      <AbsoluteFill style={{ top: PORTRAIT_WINDOW_TOP, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: PORTRAIT_PHONE_DROP - PORTRAIT_WINDOW_TOP, width: 1080, height: 1920 }}>
          <AdShot shot={forFormat(shot, format)} format={format} />
        </div>
      </AbsoluteFill>
    )}
    <SideWord word={word} line={line} format={format} />
  </AbsoluteFill>
);

/** Full-frame footage (desktop or lab screen) with a caption. */
const FullScene: React.FC<{ shot: AdShotDef; caption: string; format: Format; dark?: boolean }> = ({ shot, caption, format, dark }) => (
  <AbsoluteFill>
    <Background dark={dark} />
    <AdShot shot={forFormat(shot, format)} format={format} />
    <Caption text={caption} format={format} />
  </AbsoluteFill>
);
