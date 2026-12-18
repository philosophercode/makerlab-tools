import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import vo from "../../../public/ads/b/durations.json";
import { COLORS, loadFonts } from "../../brand";
import { Bubble, type BubbleStyle } from "./Bubble";
import { Callout } from "./Callout";
import { EndCardB } from "./EndCardB";
import { Field } from "./Field";
import { FloatingDevice } from "./FloatingDevice";
import { LINES } from "./lines";
import { QrCard } from "./QrCard";
import { BEATS, FPS, type SceneId, sceneSeconds, sceneStart } from "./timing";

/** Frames each new colour field takes to wipe over the last scene. */
const OVERLAP = 10;

const PAL = {
  orange: COLORS.primary,
  sand: "#f1e4cf",
  ink: COLORS.ink,
  peach: "#ffd0b8",
  rust: COLORS.primaryInk,
  paper: COLORS.background,
};

const LOOK: Record<string, BubbleStyle> = {
  paper: { bg: COLORS.background, ink: COLORS.ink, accent: COLORS.primaryInk, kicker: COLORS.ink },
  ink: { bg: COLORS.ink, ink: COLORS.background, accent: COLORS.primary, kicker: COLORS.inkMuted },
  orange: { bg: COLORS.primary, ink: COLORS.ink, accent: "#fff", kicker: "rgba(247,244,238,0.7)" },
};

const text = (id: SceneId) => {
  const l = LINES.find((x) => x.id === id)!;
  return l.show ?? l.text;
};
const dur = (id: SceneId) => (vo.durations as Record<string, number>)[id];
const voAt = (id: SceneId) => BEATS.find((b) => b.id === id)!.vo;

const Hello: React.FC = () => (
  <Field color={PAL.orange} x={960} y={540} reveal={0}>
    <Bubble
      text={text("hello")}
      at={voAt("hello")}
      dur={dur("hello")}
      left={150}
      top={170}
      maxWidth={860}
      size={120}
      tail="right"
      look={LOOK.paper}
      accent={["3D", "printer."]}
      kicker="Scan the code on any machine"
    />
    <Sequence from={4} layout="none">
      <QrCard left={250} top={640} size={300} tilt={-7} />
    </Sequence>
    <Sequence from={14} layout="none">
      <FloatingDevice
        spec={{
          clip: "phone-ask",
          device: "phone",
          path: "/tools/bambu-lab-x1-carbon-combo-3d-printer?src=qr",
          segments: [{ from: 0.05, to: 2.5, rate: 0.62 }],
          cx: 1400,
          cy: 560,
          screenHeight: 800,
          ry: -14,
          rx: 4,
          from: "below",
          highlights: [{ from: 0.5, to: 2.5, mark: "arrival", pad: 4 }],
          zooms: [{ at: 1.3, dur: 1.6, s: 1.22, x: 196, y: 280, tx: 1380, ty: 520 }],
        }}
      />
    </Sequence>
  </Field>
);

const Ask: React.FC = () => (
  <Field color={PAL.sand} x={200} y={540}>
    <FloatingDevice
      spec={{
        clip: "phone-ask",
        device: "phone",
        path: "/tools/bambu-lab-x1-carbon-combo-3d-printer?src=qr",
        segments: [
          { from: 2.5, to: 6.9, rate: 2.2 },
          { from: 14.85, to: 18.0, rate: 1 },
        ],
        cx: 520,
        cy: 560,
        screenHeight: 800,
        ry: 14,
        rx: 4,
        from: "left",
        highlights: [{ from: 15.3, to: 18, mark: "citation", pad: 5 }],
        zooms: [{ at: 2.05, dur: 0.7, s: 1.5, x: 196, y: 220, tx: 560, ty: 470 }],
      }}
    />
    <Bubble
      text={text("ask")}
      at={voAt("ask")}
      dur={dur("ask")}
      left={960}
      top={190}
      maxWidth={860}
      size={124}
      tail="left"
      look={LOOK.ink}
      accent={["anything."]}
      kicker="Answers cited from its own manual"
    />
    <Callout at={2.55} left={1000} top={640} label="Cited from" title="X1-Carbon SOP" page="P. 9" leader={{ dx: -440, dy: -140 }} />
  </Field>
);

const Report: React.FC = () => (
  <Field color={PAL.ink} x={1700} y={540}>
    <Bubble
      text={text("report")}
      at={voAt("report")}
      dur={dur("report")}
      left={120}
      top={210}
      maxWidth={980}
      size={104}
      tail="right"
      look={LOOK.orange}
      kicker="Report a problem in one sentence"
    />
    <FloatingDevice
      spec={{
        clip: "phone-report",
        device: "phone",
        path: "/tools/bambu-lab-x1-carbon-combo-3d-printer?src=qr",
        segments: [
          { from: 0.5, to: 6.6, rate: 3.5 },
          { from: 29.4, to: 31.7, rate: 1 },
        ],
        cx: 1400,
        cy: 560,
        screenHeight: 800,
        ry: -14,
        rx: 4,
        from: "right",
        highlights: [{ from: 29.95, to: 31.7, mark: "ticket", pad: 6 }],
        zooms: [{ at: 1.85, dur: 0.7, s: 1.3, x: 196, y: 560, tx: 1390, ty: 600 }],
      }}
    />
  </Field>
);

const Handle: React.FC = () => (
  <Field color={PAL.peach} x={960} y={1080}>
    <FloatingDevice
      spec={{
        clip: "staff-queue",
        device: "desktop",
        path: "/admin/maintenance",
        segments: [{ from: 1.4, to: 6.2, rate: 1.4 }],
        cx: 1210,
        cy: 680,
        screenHeight: 580,
        ry: -10,
        rx: 6,
        from: "below",
        highlights: [{ from: 4.6, to: 6.2, mark: "ticket", pad: 4 }],
        zooms: [{ at: 2.05, dur: 0.8, s: 1.5, x: 640, y: 612, tx: 1180, ty: 720 }],
      }}
    />
    <Bubble
      text={text("handle")}
      at={voAt("handle")}
      dur={dur("handle")}
      left={130}
      top={90}
      maxWidth={1000}
      size={116}
      tail="right"
      look={LOOK.ink}
      accent={["handle"]}
      kicker="It lands in the staff queue"
      kickerSide="left"
    />
  </Field>
);

const Plan: React.FC = () => (
  <Field color={PAL.rust} x={1920} y={0}>
    <FloatingDevice
      spec={{
        clip: "plan",
        device: "desktop",
        path: "/",
        segments: [
          { from: 3.9, to: 8.3, rate: 2.2 },
          { from: 22.3, to: 24.4, rate: 1 },
        ],
        cx: 1290,
        cy: 600,
        screenHeight: 620,
        ry: -12,
        rx: 4,
        from: "right",
        highlights: [{ from: 22.5, to: 24.4, mark: "training", pad: 6 }],
        zooms: [
          { at: 0.2, dur: 0.9, s: 1.25, x: 1220, y: 760, tx: 1400, ty: 700 },
          { at: 2.05, dur: 0.7, s: 1.55, x: 1230, y: 330, tx: 1360, ty: 560 },
        ],
      }}
    />
    <Bubble
      text={text("plan")}
      at={voAt("plan")}
      dur={dur("plan")}
      left={120}
      top={190}
      maxWidth={700}
      size={112}
      tail="right"
      look={LOOK.paper}
      accent={["build."]}
      kicker="Projects that span the whole lab"
      kickerSide="left"
      kickerChip={COLORS.background}
    />
  </Field>
);

const End: React.FC = () => (
  <Field color={PAL.paper} x={960} y={540}>
    <EndCardB vo={voAt("end")} split={2.2} dur={dur("end")} />
  </Field>
);

const SCENES: Record<SceneId, React.FC> = { hello: Hello, ask: Ask, report: Report, handle: Handle, plan: Plan, end: End };

export const AdB: React.FC = () => {
  loadFonts();
  return (
    <AbsoluteFill style={{ background: PAL.orange }}>
      {BEATS.map((b, i) => {
        const Scene = SCENES[b.id];
        const from = Math.round(sceneStart(b.id) * FPS);
        const len = Math.round(sceneSeconds(b.id) * FPS) + (i < BEATS.length - 1 ? OVERLAP : 0);
        return (
          <Sequence key={b.id} from={from} durationInFrames={len} name={b.id}>
            <Scene />
          </Sequence>
        );
      })}
      <Audio src={staticFile("ads/b/mix.wav")} />
    </AbsoluteFill>
  );
};
