// Synthesises the two notification sounds (offline, no assets needed).
// Usage: node scripts/make-sounds.mjs <outputDir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2] ?? "android/app/src/main/res/raw";
mkdirSync(out, { recursive: true });
const RATE = 22050;

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-1, Math.min(1, s)) * 32767, i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** notes: [frequency, startSeconds, decaySeconds, gain] — each note is a bell-like sine with 2 partials. */
function render(notes, seconds) {
  const buf = new Float32Array(Math.floor(RATE * seconds));
  for (const [f, start, decay, gain] of notes) {
    const from = Math.floor(start * RATE);
    for (let i = from; i < buf.length; i++) {
      const t = (i - from) / RATE;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * (4.6 / decay));
      if (env < 0.0005) break;
      buf[i] += gain * env * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.01 * t) * Math.exp(-t * 6));
    }
  }
  return buf;
}

// Rising three-note chime: "ding-ding-dong"
writeFileSync(
  join(out, "tasbeeh_chime.wav"),
  wav(
    render(
      [
        [880.0, 0.0, 1.0, 0.3],
        [1174.66, 0.16, 1.0, 0.3],
        [1567.98, 0.32, 1.5, 0.3],
      ],
      2.2,
    ),
  ),
);

// Soft low temple bell
writeFileSync(
  join(out, "tasbeeh_bell.wav"),
  wav(
    render(
      [
        [659.25, 0.0, 2.0, 0.34],
        [987.77, 0.0, 1.6, 0.16],
      ],
      2.6,
    ),
  ),
);

console.log("notification sounds written to", out);
