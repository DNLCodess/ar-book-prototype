// Generates short self-made chime clips (no licence concerns) into public/audio/.
// Usage: node scripts/gen-audio.mjs
import { writeFileSync } from 'node:fs';

const RATE = 44100;

function chime(notes, noteSec = 0.45) {
  const total = Math.round(RATE * (noteSec * notes.length + 0.6));
  const samples = new Float32Array(total);
  notes.forEach((freq, n) => {
    const start = Math.round(n * noteSec * RATE);
    for (let i = 0; start + i < total; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 3.2);
      // fundamental plus a soft octave partial for a bell-like tone
      samples[start + i] += env * (0.6 * Math.sin(2 * Math.PI * freq * t) + 0.2 * Math.sin(4 * Math.PI * freq * t));
    }
  });
  const fade = Math.round(0.15 * RATE);
  for (let i = 0; i < fade; i++) samples[total - 1 - i] *= i / fade;
  return samples;
}

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767 * 0.8), 44 + i * 2));
  return buf;
}

writeFileSync('public/audio/page0.wav', wav(chime([523.25, 659.25, 783.99]))); // C5 E5 G5
writeFileSync('public/audio/page1.wav', wav(chime([392.0, 493.88, 587.33]))); // G4 B4 D5
console.log('wrote public/audio/page0.wav, public/audio/page1.wav');
