// Generates the eight original Party Night soundboard clips as tiny 8-bit mono WAVs.
// Provenance: 100% synthesized by this script (sine/square/noise math). No samples,
// no third-party recordings, no licence obligations. Re-run: node scripts/gen-soundboard.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const RATE = 16000;
const out = new URL('../assets/sounds/board/', import.meta.url);
mkdirSync(out, { recursive: true });
let seed = 7; const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
const tone = (f, t) => Math.sin(2 * Math.PI * f * t);
const sq = (f, t) => (Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1);
const env = (t, a, d, len) => Math.min(1, t / a) * Math.max(0, Math.min(1, (len - t) / d));
function wav(name, seconds, fn) {
  const n = Math.floor(RATE * seconds), data = Buffer.alloc(n);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, fn(i / RATE, seconds))); data[i] = Math.round(128 + v * 110); }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34);
  h.write('data', 36); h.writeUInt32LE(n, 40);
  writeFileSync(new URL(`${name}.wav`, out), Buffer.concat([h, data]));
}
wav('drumroll', 1.8, (t, L) => { const hit = (t * 28) % 1; return noise() * Math.exp(-hit * 6) * 0.7 * env(t, 0.3, 0.05, L) + (t > L - 0.25 ? tone(70, t) * Math.exp(-(t - (L - 0.25)) * 8) : 0); });
wav('applause', 1.6, (t, L) => { const clap = Math.exp(-((t * 17 + Math.sin(t * 40)) % 1) * 9); return noise() * (0.35 + 0.5 * clap) * env(t, 0.15, 0.5, L); });
wav('buzzer', 0.8, (t, L) => (sq(110, t) * 0.5 + sq(113, t) * 0.4) * env(t, 0.01, 0.05, L));
wav('trombone', 1.7, (t) => { const seg = Math.min(3, Math.floor(t / 0.4)), f = [293, 277, 261, 233][seg], wob = seg === 3 ? Math.sin(t * 40) * 6 : 0; return (tone(f + wob, t) * 0.6 + tone((f + wob) * 2, t) * 0.25) * Math.min(1, ((t % 0.4) / 0.03)) * (seg === 3 ? Math.max(0, 1 - (t - 1.2) / 0.5) : 1); });
wav('airhorn', 1.1, (t, L) => (sq(440, t) * 0.35 + sq(554, t) * 0.3 + sq(659, t) * 0.25) * env(t, 0.02, 0.1, L) * (t % 0.37 < 0.33 ? 1 : 0.2));
wav('suspense', 2.0, (t, L) => (tone(98 + t * 6, t) * 0.5 + tone(103.8 + t * 6, t) * 0.4) * env(t, 0.6, 0.3, L) * (0.6 + 0.4 * Math.sin(t * 14)));
wav('tada', 1.2, (t, L) => { const f = t < 0.15 ? 523 : 659; return (tone(f, t) * 0.4 + tone(f * 1.5, t) * 0.3 + tone(f * 2, t) * 0.2) * env(t, 0.01, 0.6, L); });
wav('crickets', 1.8, (t) => { const chirp = (t % 0.6) < 0.18 && ((t * 30) % 1) < 0.5; return chirp ? tone(4200, t) * 0.5 : 0; });
console.log('soundboard clips written');
