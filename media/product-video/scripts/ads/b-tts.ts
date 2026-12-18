// Ad B narration with Gemini TTS: one cheerful voice, one clip per line.
//
//   node --experimental-strip-types scripts/ads/b-tts.ts samples   first line in a few voices → out/ad-b-voice-samples/
//   node --experimental-strip-types scripts/ads/b-tts.ts [--voice Name]   every line → public/ads/b/vo-<id>.wav (+ durations.json)
//
// GEMINI_API_KEY comes from the environment or the repo root's .env.local
// (GEMINI_ENV_FILE points elsewhere). It is never printed.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LINES } from "../../src/ads/b-hello/lines.ts";

const MODEL = process.env.TTS_MODEL ?? "gemini-2.5-pro-preview-tts";
const VOICE = "Laomedeia";
const SAMPLE_VOICES = ["Laomedeia", "Puck", "Zephyr"];
// The 2.5 TTS models take directions as a "Say …:" prefix.
const SAY = "Say cheerfully and warmly, like a friendly machine greeting someone it's happy to see, playful but natural, at a relaxed pace";

const root = new URL("../..", import.meta.url).pathname;
const tmp = process.env.CLAUDE_JOB_DIR ? join(process.env.CLAUDE_JOB_DIR, "tmp") : "/tmp";
const args = process.argv.slice(2);
const voiceArg = args.includes("--voice") ? args[args.indexOf("--voice") + 1] : VOICE;
// --only id,id re-reads just those lines (keeps the others' durations).
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;

function geminiKey(): string {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  const file = process.env.GEMINI_ENV_FILE ?? join(root, "../../.env.local");
  const line = readFileSync(file, "utf8")
    .split("\n")
    .reverse()
    .find((l) => /^\s*GEMINI_API_KEY\s*=/.test(l));
  const value = line?.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  if (!value) throw new Error(`GEMINI_API_KEY not set and not found in ${file}`);
  return value;
}

async function speak(text: string, voice: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": geminiKey() },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${SAY}: ${text}` }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
        },
      }),
    });
    const j = (await res.json()) as {
      candidates?: { content?: { parts?: { inlineData?: { data: string } }[] } }[];
      error?: { message: string };
    };
    const data = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
    if (res.ok && data) return Buffer.from(data, "base64");
    if (attempt >= 4) throw new Error(`TTS failed (${res.status}): ${j.error?.message ?? "no audio"}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

/** Raw 24 kHz 16-bit mono PCM → 48 kHz WAV, silence trimmed, about -16 LUFS. */
function toWav(pcm: Buffer, out: string): void {
  const raw = join(tmp, `b-tts-${Date.now()}.pcm`);
  writeFileSync(raw, pcm);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", raw,
    "-af",
    "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
    "-ar", "48000",
    out,
  ]);
  renameSync(raw, `${raw}.done`);
}

const seconds = (file: string) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());

if (args[0] === "samples") {
  const dir = join(root, "out", "ad-b-voice-samples");
  mkdirSync(dir, { recursive: true });
  for (const v of SAMPLE_VOICES) {
    const file = join(dir, `${LINES[0].id}-${v}.wav`);
    toWav(await speak(LINES[0].say ?? LINES[0].text, v), file);
    console.log(`${v}: ${seconds(file).toFixed(2)} s → ${file}`);
  }
} else {
  const dir = join(root, "public", "ads", "b");
  mkdirSync(dir, { recursive: true });
  const durFile = join(dir, "durations.json");
  const durations: Record<string, number> = only ? JSON.parse(readFileSync(durFile, "utf8")).durations : {};
  for (const line of LINES) {
    if (only && !only.includes(line.id)) continue;
    const file = join(dir, `vo-${line.id}.wav`);
    toWav(await speak(line.say ?? line.text, voiceArg), file);
    durations[line.id] = Number(seconds(file).toFixed(3));
    console.log(`${line.id}: ${durations[line.id]} s`);
  }
  writeFileSync(durFile, JSON.stringify({ model: MODEL, voice: voiceArg, durations }, null, 2) + "\n");
}
