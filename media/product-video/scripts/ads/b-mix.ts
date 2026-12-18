// Ad B's soundtrack: the narration clips placed on the ad's clock, the music
// bed set well under them and ducked (sidechain) while a line plays, the whole
// mix loudness-normalised (two-pass loudnorm) to -16 LUFS, -1.5 dBTP.
// Writes public/ads/b/mix.wav, which the composition plays.
//
//   node --experimental-strip-types scripts/ads/b-music.ts && node --experimental-strip-types scripts/ads/b-mix.ts
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { LINES } from "../../src/ads/b-hello/lines.ts";
import { type SceneId, TOTAL_SECONDS, voStart } from "../../src/ads/b-hello/timing.ts";

const dir = join(new URL("../..", import.meta.url).pathname, "public", "ads", "b");
const music = join(dir, "music.wav");
const out = join(dir, "mix.wav");
// Music sits this far under the voices (each clip is about -16 LUFS) before ducking.
const MUSIC_LUFS = -24;

const ffmpeg = (args: string[]) => execFileSync("ffmpeg", ["-hide_banner", "-nostats", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });
const stderrOf = (args: string[]) => spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { encoding: "utf8" }).stderr;
const integrated = (file: string) => {
  const log = stderrOf(["-i", file, "-af", "ebur128", "-f", "null", "-"]);
  return Number(/I:\s+(-?[\d.]+) LUFS/.exec(log.slice(log.lastIndexOf("Summary")))![1]);
};

const musicGain = MUSIC_LUFS - integrated(music);
const inputs = ["-i", music, ...LINES.flatMap((l) => ["-i", join(dir, `vo-${l.id}.wav`)])];
const vo = LINES.map((l, i) => {
  const ms = Math.round(voStart(l.id as SceneId) * 1000);
  return `[${i + 1}]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${ms}|${ms}[v${i}]`;
});
const graph = (tail: string) =>
  [
    ...vo,
    `${LINES.map((_, i) => `[v${i}]`).join("")}amix=inputs=${LINES.length}:normalize=0:duration=longest,apad[vo]`,
    `[vo]asplit[voice][key]`,
    `[0]aformat=sample_rates=48000:channel_layouts=stereo,volume=${musicGain.toFixed(2)}dB[bed]`,
    `[bed][key]sidechaincompress=threshold=0.02:ratio=5:attack=15:release=420:makeup=1[ducked]`,
    `[ducked][voice]amix=inputs=2:normalize=0:duration=first,atrim=0:${TOTAL_SECONDS.toFixed(3)},${tail}`,
  ].join(";");

// Pass 1: measure. Pass 2: normalise linearly with the measured values.
const log = stderrOf([...inputs, "-filter_complex", graph("loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json"), "-f", "null", "-"]);
const m = JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1)) as Record<string, string>;
ffmpeg([
  ...inputs,
  "-filter_complex",
  graph(
    `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`
  ),
  "-ar",
  "48000",
  "-c:a",
  "pcm_s16le",
  out,
]);
console.log(`music gain ${musicGain.toFixed(1)} dB; mix ${integrated(out).toFixed(1)} LUFS → ${out}`);
