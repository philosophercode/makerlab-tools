// Ad C, "2 a.m.": synthesises the original ambient score from the shared cue
// sheet (src/ads/c-2am/timing.ts) and writes public/ads/c/music.wav, normalised
// to -16 LUFS with ffmpeg's two-pass loudnorm. Soft additive pad chords, a
// piano-like pluck motif on every line and cut, a breath into "Fixed." and a
// swell as the picture warms. Nothing sampled or downloaded.
//
//   node --experimental-strip-types scripts/ads/c-music.ts
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHORDS, CUE, PLUCKS } from "../../src/ads/c-2am/timing.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = join(ROOT, "public/ads/c");
const RAW = join(OUT_DIR, "music-raw.wav");
const OUT = join(OUT_DIR, "music.wav");

const SR = 48000;
const N = Math.round(CUE.total * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const padL = new Float32Array(N);
const padR = new Float32Array(N);

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));
// Deterministic "randomness", so every run writes the same file.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Piecewise-linear curve through [time, value] points. */
function curve(points: [number, number][]) {
  return (t: number) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [t1, v1] = points[i];
      const [t0, v0] = points[i - 1];
      if (t <= t1) return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0));
    }
    return points[points.length - 1][1];
  };
}

// Pad level and brightness: hushed at night, a swell as the picture warms.
const padGain = curve([
  [0, 0],
  [2.6, 0.55],
  [16.0, 0.6],
  [19.2, 0.62],
  [21.4, 1.0],
  [23.6, 0.78],
  [29.6, 0.82],
  [31.4, 0.7],
  [CUE.total, 0],
]);
const bright = curve([
  [0, 0.28],
  [12.8, 0.34],
  [19.2, 0.4],
  [21.6, 0.72],
  [29.6, 0.62],
  [CUE.total, 0.5],
]);

// ---- Pad: additive voices, two detuned copies each, panned apart ----------
CHORDS.forEach((chord, i) => {
  const start = Math.max(0, chord.at - 0.35);
  const next = CHORDS[i + 1]?.at ?? CUE.total;
  const attack = 1.5;
  const release = 2.2;
  const endT = Math.min(CUE.total, next + release);
  const s0 = Math.floor(start * SR);
  const s1 = Math.floor(endT * SR);
  for (const note of chord.notes) {
    const low = note < 48;
    for (const cents of [-5, 5]) {
      const f0 = hz(note) * Math.pow(2, cents / 1200);
      const pan = cents < 0 ? 0.35 : 0.65;
      const lfoRate = 0.08 + rand() * 0.12;
      const lfoPhase = rand() * Math.PI * 2;
      const phases = [1, 2, 3, 4, 5, 6].map(() => rand() * Math.PI * 2);
      const vGain = (low ? 0.9 : 0.55) / chord.notes.length;
      for (let s = s0; s < s1; s++) {
        const t = s / SR;
        const env = smooth((t - start) / attack) * (t > next ? 1 - smooth((t - next) / release) : 1);
        if (env <= 0) continue;
        const b = bright(t) * (low ? 0.6 : 1);
        const lfo = 1 + 0.18 * Math.sin(2 * Math.PI * lfoRate * t + lfoPhase);
        let v = 0;
        let a = 1;
        for (let k = 1; k <= 6; k++) {
          v += a * Math.sin(2 * Math.PI * f0 * k * t + phases[k - 1]) / Math.pow(k, 1.2);
          a *= b;
        }
        const out = v * env * lfo * vGain * padGain(t);
        padL[s] += out * Math.cos((pan * Math.PI) / 2);
        padR[s] += out * Math.sin((pan * Math.PI) / 2);
      }
    }
  }
});

// ---- Sub swell and a breath into "Fixed." ---------------------------------
const subEnv = curve([
  [CUE.fixed - 0.2, 0],
  [CUE.warm + 1.0, 0.16],
  [CUE.wall + 1.6, 0.05],
  [CUE.end, 0.06],
  [CUE.total - 0.6, 0],
]);
let lp = 0;
const breath = curve([
  [CUE.fixed - 2.4, 0],
  [CUE.fixed - 0.05, 0.06],
  [CUE.fixed + 0.3, 0],
]);
for (let s = 0; s < N; s++) {
  const t = s / SR;
  const sub = subEnv(t) * (Math.sin(2 * Math.PI * hz(36) * t) + 0.35 * Math.sin(2 * Math.PI * hz(48) * t));
  lp += 0.02 * ((rand() * 2 - 1) - lp);
  const air = lp * breath(t) * 6;
  padL[s] += sub + air;
  padR[s] += sub + air;
}

// ---- Pluck: a soft, slightly inharmonic, piano-like tone ------------------
const plL = new Float32Array(N);
const plR = new Float32Array(N);
for (const [at, midi, vel] of PLUCKS) {
  const f0 = hz(midi);
  const s0 = Math.floor(at * SR);
  const len = Math.floor(5 * SR);
  const pan = 0.5 + (midi - 72) * 0.012;
  const B = 0.00025;
  for (let k = 1; k <= 10; k++) {
    const fk = f0 * k * Math.sqrt(1 + B * k * k);
    if (fk > 16000) break;
    const amp = (vel / Math.pow(k, 1.35)) * (k === 2 ? 0.7 : 1);
    const tau = 2.6 / (1 + 0.7 * (k - 1)) * (440 / Math.max(220, f0)) ** 0.4;
    const ph = rand() * Math.PI * 2;
    for (let i = 0; i < len && s0 + i < N; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.004) * Math.exp(-t / tau);
      const v = amp * env * Math.sin(2 * Math.PI * fk * t + ph) * 0.22;
      plL[s0 + i] += v * Math.cos((pan * Math.PI) / 2);
      plR[s0 + i] += v * Math.sin((pan * Math.PI) / 2);
    }
  }
}

// ---- Reverb: a small Freeverb (8 combs + 4 allpasses per side) -------------
function reverb(input: Float32Array, spread: number, room = 0.86, damp = 0.35): Float32Array {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => Math.round(((n + spread) * SR) / 44100));
  const alls = [556, 441, 341, 225].map((n) => Math.round(((n + spread) * SR) / 44100));
  const out = new Float32Array(input.length);
  for (const size of combs) {
    const buf = new Float32Array(size);
    let idx = 0;
    let store = 0;
    for (let i = 0; i < input.length; i++) {
      const y = buf[idx];
      store = y * (1 - damp) + store * damp;
      buf[idx] = input[i] * 0.015 + store * room;
      idx = (idx + 1) % size;
      out[i] += y;
    }
  }
  for (const size of alls) {
    const buf = new Float32Array(size);
    let idx = 0;
    for (let i = 0; i < out.length; i++) {
      const b = buf[idx];
      const y = -out[i] + b;
      buf[idx] = out[i] + b * 0.5;
      idx = (idx + 1) % size;
      out[i] = y;
    }
  }
  return out;
}

const mixL = new Float32Array(N);
const mixR = new Float32Array(N);
for (let s = 0; s < N; s++) {
  mixL[s] = padL[s] * 0.8 + plL[s] * 0.75;
  mixR[s] = padR[s] * 0.8 + plR[s] * 0.75;
}
const wetL = reverb(mixL, 0);
const wetR = reverb(mixR, 23);
const tailFade = curve([
  [CUE.total - 1.4, 1],
  [CUE.total, 0],
]);
for (let s = 0; s < N; s++) {
  const t = s / SR;
  const g = tailFade(t) * Math.min(1, t / 0.05);
  L[s] = (mixL[s] * 0.7 + wetL[s] * 0.55) * g;
  R[s] = (mixR[s] * 0.7 + wetR[s] * 0.55) * g;
}

// ---- Write 16-bit WAV, peak at -3 dBFS; ffmpeg sets the loudness ----------
let peak = 0;
for (let s = 0; s < N; s++) peak = Math.max(peak, Math.abs(L[s]), Math.abs(R[s]));
const norm = 0.7 / peak;
const data = Buffer.alloc(N * 4);
for (let s = 0; s < N; s++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[s] * norm)) * 32767), s * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[s] * norm)) * 32767), s * 4 + 2);
}
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVE", 8);
header.write("fmt ", 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(data.length, 40);
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(RAW, Buffer.concat([header, data]));

// Two-pass loudnorm (linear), so the dynamics of the swell survive.
const TARGET = "I=-16:TP=-1.5:LRA=11";
const pass1 = spawnSync("ffmpeg", ["-hide_banner", "-i", RAW, "-af", `loudnorm=${TARGET}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
const json = pass1.stderr.slice(pass1.stderr.lastIndexOf("{"));
const m = JSON.parse(json.slice(0, json.indexOf("}") + 1));
const af = `loudnorm=${TARGET}:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`;
const pass2 = spawnSync("ffmpeg", ["-hide_banner", "-y", "-i", RAW, "-af", af, "-ar", String(SR), "-c:a", "pcm_s16le", OUT], { encoding: "utf8" });
if (pass2.status !== 0) throw new Error(pass2.stderr);
console.log(`music: ${OUT} (${CUE.total}s; measured ${m.input_i} LUFS → -16)`);
