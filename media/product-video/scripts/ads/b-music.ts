// Ad B's music bed, synthesised from scratch (no samples, nothing downloaded):
// a plucky marimba-like arpeggio, a round sine bass, a soft kick, snaps and a
// shaker at 105 BPM, cut to the ad's scene beats. Writes public/ads/b/music.wav.
//
//   node --experimental-strip-types scripts/ads/b-music.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BEAT, BEATS, TOTAL_SECONDS } from "../../src/ads/b-hello/timing.ts";

const SR = 48000;
const TAIL = 0.6;
const N = Math.ceil((TOTAL_SECONDS + TAIL) * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const beatAt = (id: string) => BEATS.find((b) => b.id === id)!.from;
const END = beatAt("end");

// Deterministic noise so every render is identical.
let seed = 1234567;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32 - 0.5;
};

function add(start: number, len: number, pan: number, fn: (t: number) => number) {
  const i0 = Math.round(start * SR);
  const n = Math.round(len * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n && i0 + i < N; i++) {
    if (i0 + i < 0) continue;
    const v = fn(i / SR);
    L[i0 + i] += v * gl;
    R[i0 + i] += v * gr;
  }
}

/** A struck bar: fundamental, the marimba's ~4x overtone, a bright tick. */
function marimba(start: number, midi: number, vel: number, pan: number) {
  const f = hz(midi);
  const decay = midi > 76 ? 0.22 : midi > 68 ? 0.32 : 0.45;
  add(start, decay * 5, pan, (t) => {
    const atk = Math.min(1, t / 0.002);
    return (
      vel *
      atk *
      (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay) +
        0.22 * Math.sin(2 * Math.PI * f * 3.98 * t) * Math.exp(-t / (decay * 0.22)) +
        0.05 * Math.sin(2 * Math.PI * f * 9.9 * t) * Math.exp(-t / 0.012))
    );
  });
}

function bass(start: number, midi: number, vel: number) {
  const f = hz(midi);
  add(start, 0.9, 0, (t) => {
    const atk = Math.min(1, t / 0.006);
    const x = Math.sin(2 * Math.PI * f * t) + 0.18 * Math.sin(4 * Math.PI * f * t);
    return vel * atk * Math.tanh(1.4 * x) * Math.exp(-t / 0.32);
  });
}

function kick(start: number, vel: number) {
  let phase = 0;
  add(start, 0.4, 0, (t) => {
    const f = 46 + 110 * Math.exp(-t / 0.03);
    phase += (2 * Math.PI * f) / SR;
    return vel * Math.sin(phase) * Math.exp(-t / 0.13);
  });
}

function snap(start: number, vel: number) {
  let prev = 0;
  add(start, 0.12, 0.15, (t) => {
    const n = rand();
    const hp = n - prev; // crude high-pass
    prev = n;
    return vel * (0.8 * hp * Math.exp(-t / 0.018) + 0.25 * Math.sin(2 * Math.PI * 1750 * t) * Math.exp(-t / 0.01));
  });
}

function shaker(start: number, vel: number, pan: number) {
  let prev = 0;
  add(start, 0.08, pan, (t) => {
    const n = rand();
    const hp = n - prev;
    prev = n;
    const env = Math.min(1, t / 0.008) * Math.exp(-t / 0.022);
    return vel * hp * env;
  });
}

// One chord per bar; the "something wrong?" bars lean minor, then resolve.
const CHORDS: number[][] = [
  [60, 64, 67, 72], // C
  [55, 59, 62, 67], // G
  [57, 60, 64, 69], // Am
  [53, 57, 60, 65], // F
  [57, 60, 64, 69], // Am
  [52, 55, 59, 64], // Em
  [53, 57, 60, 65], // F
  [55, 59, 62, 67], // G
  [60, 64, 67, 72], // C
  [57, 60, 64, 69], // Am
  [53, 57, 60, 65], // F (G on beat 3)
  [60, 64, 67, 72], // C, held
];
const chordAt = (beat: number) => {
  const bar = Math.floor(beat / 4);
  if (bar === 10 && beat % 4 >= 2) return [55, 59, 62, 67];
  return CHORDS[Math.min(bar, CHORDS.length - 1)];
};

// Eighth-note arpeggio: (eighth in bar, chord tone, velocity).
const ARP: [number, number, number][] = [
  [0, 0, 1],
  [1, 2, 0.6],
  [2, 1, 0.75],
  [3, 3, 0.65],
  [5, 2, 0.7],
  [6, 1, 0.55],
  [7, 3, 0.8],
];

const FINAL = 44; // the last chord rings from here
for (let bar = 0; bar * 4 < FINAL; bar++) {
  for (const [e, tone, vel] of ARP) {
    const beat = bar * 4 + e / 2;
    if (beat >= FINAL) continue;
    const chord = chordAt(beat);
    const t = beat * BEAT;
    const pan = tone % 2 ? 0.35 : -0.35;
    marimba(t, chord[tone] + 12, 0.32 * vel, pan);
    // A soft echo a dotted-eighth later, opposite side, for width.
    marimba(t + BEAT * 0.75, chord[tone] + 12, 0.08 * vel, -pan);
  }
}
for (let beat = 0; beat < FINAL; beat++) {
  const t = beat * BEAT;
  const inBar = beat % 4;
  const chord = chordAt(beat);
  if (inBar === 0) bass(t, chord[0] - 24 + (chord[0] < 57 ? 12 : 0), 0.5);
  if (inBar === 1) bass(t + BEAT / 2, chord[0] - 24 + (chord[0] < 57 ? 12 : 0), 0.32);
  const groove = beat >= 4 && beat < END;
  if (groove && (inBar === 0 || inBar === 2)) kick(t, 0.75);
  if (groove && (inBar === 1 || inBar === 3)) snap(t, 0.2);
  if (beat >= 8 && beat < END) {
    shaker(t + BEAT / 2, 0.16, 0.5);
    shaker(t + BEAT / 4, 0.06, -0.5);
    shaker(t + (3 * BEAT) / 4, 0.06, -0.5);
  }
}
// Final chord: rolled, low to high, with a kick and the root underneath.
const last = [48, 60, 64, 67, 72, 76, 79];
last.forEach((m, i) => marimba(FINAL * BEAT + i * 0.035, m, 0.3, (i / (last.length - 1)) * 1.2 - 0.6));
kick(FINAL * BEAT, 0.6);
bass(FINAL * BEAT, 48, 0.5);

// A small room: two short reflections per side.
const room = (buf: Float32Array, d1: number, d2: number) => {
  const out = new Float32Array(buf);
  const a = Math.round(d1 * SR);
  const b = Math.round(d2 * SR);
  for (let i = 0; i < N; i++) {
    if (i >= a) out[i] += 0.16 * out[i - a];
    if (i >= b) out[i] += 0.1 * buf[i - b];
  }
  return out;
};
const outL = room(L, 0.071, 0.113);
const outR = room(R, 0.083, 0.127);

// Fade the tail, normalise the peak to -3 dBFS, write 16-bit stereo WAV.
const fadeFrom = Math.round((TOTAL_SECONDS - 0.4) * SR);
for (let i = fadeFrom; i < N; i++) {
  const g = Math.max(0, 1 - (i - fadeFrom) / (N - fadeFrom));
  outL[i] *= g;
  outR[i] *= g;
}
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
const gain = Math.pow(10, -3 / 20) / peak;
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outL[i] * gain)) * 32767), i * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outR[i] * gain)) * 32767), i * 4 + 2);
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
const out = join(new URL("../..", import.meta.url).pathname, "public", "ads", "b", "music.wav");
writeFileSync(out, Buffer.concat([header, data]));
console.log(`music: ${(N / SR).toFixed(2)} s → ${out}`);
