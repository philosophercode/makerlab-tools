/**
 * Ad A's music bed, synthesised from scratch (no samples, nothing downloaded):
 * 120 BPM four-on-the-floor, claps on 2 and 4, offbeat hats, a pumping
 * D–A–Bm–G pad, an 8th-note bass, a bright 16th pluck, chord stabs where each
 * word lands, a riser through the montage and an impact on the end card.
 *
 *   node --experimental-strip-types scripts/ads/a-music.ts
 *
 * Writes out/ad-a-music-raw.wav, then loudness-normalises it with ffmpeg
 * (two-pass loudnorm, −14 LUFS, −1 dBTP) to public/ads/a/music.wav.
 * Beat grid and cue beats are shared with the edit (src/ads/a-scan-ask/beats.ts).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BPM, CUES, TOTAL_BEATS, WORD_BEATS } from "../../src/ads/a-scan-ask/beats.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SR = 44100;
const BEAT = 60 / BPM;
const LEN = TOTAL_BEATS * BEAT;
const N = Math.ceil(LEN * SR);

const L = new Float32Array(N);
const R = new Float32Array(N);
const revL = new Float32Array(N); // reverb send
const revR = new Float32Array(N);

// Deterministic noise, so every run writes the same file.
let seed = 0x2f6e2b1;
const noise = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return ((seed >>> 0) / 0xffffffff) * 2 - 1;
};

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const beatT = (b: number) => b * BEAT;

/** Add a mono voice into the mix at time t with gain and pan (−1..1). */
function add(t: number, buf: Float32Array, gain: number, pan = 0, send = 0) {
  const start = Math.round(t * SR);
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < buf.length; i++) {
    const j = start + i;
    if (j < 0 || j >= N) continue;
    L[j] += buf[i] * gl;
    R[j] += buf[i] * gr;
    if (send) {
      revL[j] += buf[i] * gl * send;
      revR[j] += buf[i] * gr * send;
    }
  }
}

/** One-pole filters and a state-variable band-pass, enough for drums and sweeps. */
function lowpass(buf: Float32Array, cutoff: (i: number) => number) {
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = 1 - Math.exp((-2 * Math.PI * cutoff(i)) / SR);
    y += a * (buf[i] - y);
    buf[i] = y;
  }
  return buf;
}
function highpass(buf: Float32Array, cutoff: number) {
  const a = Math.exp((-2 * Math.PI * cutoff) / SR);
  let px = 0;
  let py = 0;
  for (let i = 0; i < buf.length; i++) {
    const y = a * (py + buf[i] - px);
    px = buf[i];
    py = y;
    buf[i] = y;
  }
  return buf;
}
function bandpass(buf: Float32Array, freq: (i: number) => number, q: number) {
  let low = 0;
  let band = 0;
  for (let i = 0; i < buf.length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(freq(i), SR / 6)) / SR);
    const high = buf[i] - low - band / q;
    band += f * high;
    low += f * band;
    buf[i] = band;
  }
  return buf;
}

/** Band-limited saw (additive), so bright pads do not alias. */
function saw(phase: number, f: number) {
  const maxH = Math.min(40, Math.floor(9000 / f));
  let s = 0;
  for (let h = 1; h <= maxH; h++) s += Math.sin(phase * h) / h;
  return s * 0.55;
}

// ---- Instruments ----------------------------------------------------------

function kick(): Float32Array {
  const len = Math.round(0.42 * SR);
  const b = new Float32Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 46 + 110 * Math.exp(-t * 28);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.exp(-t * 7.5);
    b[i] = Math.tanh(Math.sin(ph) * env * 1.6) + (t < 0.004 ? noise() * 0.4 * (1 - t / 0.004) : 0);
  }
  return b;
}

function clap(): Float32Array {
  const len = Math.round(0.3 * SR);
  const b = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    // Three quick bursts, then a tail.
    let env = Math.exp(-t * 14) * 0.7;
    for (const o of [0, 0.011, 0.022]) if (t >= o) env += Math.exp(-(t - o) * 180) * 0.8;
    b[i] = noise() * env;
  }
  return bandpass(b, () => 1300, 1.4);
}

function hat(open = false): Float32Array {
  const len = Math.round((open ? 0.22 : 0.06) * SR);
  const b = new Float32Array(len);
  for (let i = 0; i < len; i++) b[i] = noise() * Math.exp(-(i / SR) * (open ? 16 : 70));
  return highpass(b, 7000);
}

function crash(dur = 2.2): Float32Array {
  const len = Math.round(dur * SR);
  const b = new Float32Array(len);
  for (let i = 0; i < len; i++) b[i] = noise() * Math.exp(-(i / SR) * 2.2);
  return highpass(b, 4200);
}

function bassNote(note: number, dur: number): Float32Array {
  const len = Math.round(dur * SR);
  const b = new Float32Array(len);
  const f = midi(note);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 4) * Math.min(1, (len - i) / 300);
    b[i] = (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.12 * saw(ph, f)) * env;
  }
  return lowpass(b, (i) => 300 + 1400 * Math.exp(-(i / SR) * 18));
}

function padChord(notes: number[], dur: number, bright = 1): Float32Array {
  const len = Math.round(dur * SR);
  const b = new Float32Array(len);
  const voices = notes.flatMap((n) => [-0.11, 0, 0.12].map((d) => ({ f: midi(n + d), ph: Math.abs(noise()) * 6 })));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let s = 0;
    for (const v of voices) {
      v.ph += (2 * Math.PI * v.f) / SR;
      s += saw(v.ph, v.f);
    }
    const env = Math.min(1, t / 0.05) * Math.min(1, (len - i) / (0.08 * SR));
    b[i] = (s / voices.length) * env;
  }
  return lowpass(b, () => 2200 * bright);
}

function stab(notes: number[]): Float32Array {
  const len = Math.round(0.7 * SR);
  const b = new Float32Array(len);
  const voices = notes.flatMap((n) => [-0.08, 0.09].map((d) => ({ f: midi(n + d), ph: 0 })));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let s = 0;
    for (const v of voices) {
      v.ph += (2 * Math.PI * v.f) / SR;
      s += saw(v.ph, v.f);
    }
    b[i] = (s / voices.length) * Math.min(1, t / 0.002) * Math.exp(-t * 6);
  }
  return lowpass(b, (i) => 600 + 7000 * Math.exp(-(i / SR) * 9));
}

function pluck(note: number): Float32Array {
  const len = Math.round(0.32 * SR);
  const b = new Float32Array(len);
  const f = midi(note);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * f) / SR;
    // A soft square: odd harmonics.
    const sq = Math.sin(ph) + Math.sin(3 * ph) / 3 + Math.sin(5 * ph) / 5 + Math.sin(7 * ph) / 7;
    b[i] = sq * Math.min(1, t / 0.002) * Math.exp(-t * 14);
  }
  return lowpass(b, (i) => 900 + 5000 * Math.exp(-(i / SR) * 20));
}

function riser(dur: number): Float32Array {
  const len = Math.round(dur * SR);
  const b = new Float32Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    ph += (2 * Math.PI * (220 * Math.pow(4, p))) / SR;
    b[i] = noise() * 0.9;
    b[i] = b[i] * Math.pow(p, 1.6);
  }
  bandpass(b, (i) => 400 * Math.pow(18, i / len), 2.2);
  let ph2 = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    ph2 += (2 * Math.PI * (330 * Math.pow(4, p))) / SR;
    b[i] += Math.sin(ph2) * 0.18 * Math.pow(p, 2);
  }
  return b;
}

function boom(): Float32Array {
  const len = Math.round(2.2 * SR);
  const b = new Float32Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (36 + 70 * Math.exp(-t * 9))) / SR;
    b[i] = Math.sin(ph) * Math.exp(-t * 2.2);
  }
  return b;
}

// ---- Arrangement ----------------------------------------------------------

// D – A – Bm – G, one chord a bar (MIDI notes: pad voicing, bass root).
const CHORDS = [
  { pad: [62, 66, 69, 74], bass: 38, arp: [74, 78, 81, 86] }, // D
  { pad: [61, 64, 69, 73], bass: 45, arp: [73, 76, 81, 85] }, // A
  { pad: [62, 66, 71, 74], bass: 47, arp: [74, 78, 83, 86] }, // Bm
  { pad: [62, 67, 71, 74], bass: 43, arp: [74, 79, 83, 86] }, // G
];
const chordAt = (beat: number) => CHORDS[Math.floor(beat / 4) % 4];

const K = kick();
const C = clap();
const H = hat();
const HO = hat(true);
const DROP = CUES.end; // the end card
const RISE_FROM = CUES.montage;

// Sidechain: the pad and bass duck on every kick while the groove runs.
const duck = new Float32Array(N).fill(1);
for (let b = 0; b < DROP - 2; b++) {
  const s = Math.round(beatT(b) * SR);
  for (let i = 0; i < 0.3 * SR && s + i < N; i++) duck[s + i] = Math.min(duck[s + i], 0.25 + 0.75 * Math.min(1, i / (0.3 * SR)) ** 0.7);
}

// Pad and bass go to their own buffers so the sidechain can act on them.
const pumpL = new Float32Array(N);
const pumpR = new Float32Array(N);
function addPump(t: number, buf: Float32Array, gain: number, spread = 0) {
  const start = Math.round(t * SR);
  for (let i = 0; i < buf.length; i++) {
    const j = start + i;
    if (j < 0 || j >= N) continue;
    // A tiny Haas offset for width on the pad.
    pumpL[j] += buf[i] * gain;
    const k = j + Math.round(spread * SR);
    if (k < N) pumpR[k] += buf[i] * gain;
  }
}

for (let bar = 0; bar < DROP / 4; bar++) {
  const b0 = bar * 4;
  const ch = chordAt(b0);
  addPump(beatT(b0), padChord(ch.pad, 4 * BEAT + 0.05, b0 >= RISE_FROM ? 1.6 : 1), 0.34, 0.012);
  for (let e = 0; e < 8; e++) {
    const beat = b0 + e / 2;
    if (beat >= DROP - 2) break; // bass drops out under the last of the riser
    addPump(beatT(beat), bassNote(ch.bass, BEAT / 2 - 0.01), e % 2 ? 0.42 : 0.5);
  }
}

for (let b = 0; b < DROP; b++) {
  const tension = b >= DROP - 2;
  if (!tension) add(beatT(b), K, 0.95);
  if (b % 2 === 1 && !tension) add(beatT(b), C, 0.55, 0.05, 0.35);
  add(beatT(b + 0.5), b % 4 === 3 ? HO : H, b < 2 ? 0.0 : 0.22, 0.25);
  if (b >= WORD_BEATS[1]) add(beatT(b + 0.25), H, 0.09, -0.3);
  if (b >= WORD_BEATS[1]) add(beatT(b + 0.75), H, 0.09, -0.3);
}

// Pluck arpeggio from the first "Ask." onwards: 16ths over the chord tones.
for (let s = WORD_BEATS[1] * 4; s < DROP * 4; s++) {
  const beat = s / 4;
  const ch = chordAt(beat);
  const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
  const n = ch.arp[pattern[s % 8]];
  add(beatT(beat), pluck(n), 0.11, s % 2 ? 0.45 : -0.45, 0.5);
}

// A stab and a crash where each word lands.
for (const wb of WORD_BEATS) {
  add(beatT(wb), stab(chordAt(wb).pad.map((n) => n + 12)), 0.42, 0, 0.6);
  add(beatT(wb), crash(1.2), wb === 0 ? 0.14 : 0.1, 0.1, 0.3);
}

// Snare roll accelerating into the drop, then the riser over the montage.
for (let b = DROP - 4; b < DROP; b += b < DROP - 2 ? 0.5 : 0.25) add(beatT(b), C, 0.18 + 0.12 * ((b - (DROP - 4)) / 4), 0, 0.3);
for (let b = DROP - 1; b < DROP; b += 0.125) add(beatT(b), C, 0.22, 0, 0.3);
add(beatT(RISE_FROM), riser((DROP - RISE_FROM) * BEAT), 0.5, 0, 0.4);

// The drop: impact, big chord, crash, then the tail rings out.
add(beatT(DROP), K, 1.0);
add(beatT(DROP), boom(), 0.7);
add(beatT(DROP), crash(3), 0.22, 0, 0.5);
const tail = (TOTAL_BEATS - DROP) * BEAT;
const big = padChord([50, 57, 62, 66, 69, 74, 78], tail, 1.8);
for (let i = 0; i < big.length; i++) big[i] *= Math.exp(-(i / SR) * 0.55);
add(beatT(DROP), big, 0.5, 0, 0.5);
add(beatT(DROP), stab([62, 66, 69, 74, 78]), 0.5, 0, 0.7);
// A last few plucks, falling away.
[86, 81, 78, 74, 69, 66].forEach((n, i) => add(beatT(DROP + 0.5 + i * 0.5), pluck(n), 0.1 * Math.pow(0.8, i), i % 2 ? 0.4 : -0.4, 0.8));

// ---- Mix ------------------------------------------------------------------

for (let i = 0; i < N; i++) {
  L[i] += pumpL[i] * duck[i];
  R[i] += pumpR[i] * duck[i];
}

// Reverb: parallel combs + allpasses per side (Schroeder), on the send bus.
function reverb(input: Float32Array, offset: number): Float32Array {
  const out = new Float32Array(N);
  const combs = [1557, 1617, 1491, 1422].map((d) => d + offset);
  for (const d of combs) {
    const line = new Float32Array(d);
    let idx = 0;
    let lp = 0;
    for (let i = 0; i < N; i++) {
      const y = line[idx];
      lp = y * 0.7 + lp * 0.3;
      line[idx] = input[i] + lp * 0.8;
      idx = (idx + 1) % d;
      out[i] += y * 0.25;
    }
  }
  for (const d of [225, 556].map((x) => x + offset)) {
    const line = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < N; i++) {
      const buf = line[idx];
      const y = -out[i] + buf;
      line[idx] = out[i] + buf * 0.5;
      idx = (idx + 1) % d;
      out[i] = y;
    }
  }
  return out;
}
const wetL = reverb(revL, 0);
const wetR = reverb(revR, 23);
for (let i = 0; i < N; i++) {
  L[i] += wetL[i] * 0.35;
  R[i] += wetR[i] * 0.35;
}

// Fade the last half second, soft-clip, write 16-bit stereo.
const fadeFrom = N - Math.round(0.6 * SR);
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const pcm = Buffer.alloc(44 + N * 4);
pcm.write("RIFF", 0);
pcm.writeUInt32LE(36 + N * 4, 4);
pcm.write("WAVEfmt ", 8);
pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20);
pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(SR, 24);
pcm.writeUInt32LE(SR * 4, 28);
pcm.writeUInt16LE(4, 32);
pcm.writeUInt16LE(16, 34);
pcm.write("data", 36);
pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const f = i > fadeFrom ? 1 - (i - fadeFrom) / (N - fadeFrom) : 1;
  const l = Math.tanh((L[i] / peak) * 1.2) * 0.9 * f;
  const r = Math.tanh((R[i] / peak) * 1.2) * 0.9 * f;
  pcm.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  pcm.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
}

const raw = join(ROOT, "out/ad-a-music-raw.wav");
const final = join(ROOT, "public/ads/a/music.wav");
mkdirSync(dirname(raw), { recursive: true });
mkdirSync(dirname(final), { recursive: true });
writeFileSync(raw, pcm);
console.log(`raw: ${raw} (${LEN.toFixed(2)} s)`);

// Two-pass loudnorm: measure, then apply linearly to −14 LUFS / −1 dBTP.
const target = "I=-14:TP=-1:LRA=11";
const probe = spawnSync("ffmpeg", ["-hide_banner", "-i", raw, "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
const res = JSON.parse(probe.slice(probe.lastIndexOf("{"), probe.lastIndexOf("}") + 1));
const filter = `loudnorm=${target}:measured_I=${res.input_i}:measured_TP=${res.input_tp}:measured_LRA=${res.input_lra}:measured_thresh=${res.input_thresh}:offset=${res.target_offset}:linear=true`;
execFileSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", "-i", raw, "-af", filter, "-ar", "48000", final]);
console.log(`final: ${final} (measured ${res.input_i} LUFS → −14)`);
