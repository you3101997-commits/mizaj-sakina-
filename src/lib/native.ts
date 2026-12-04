import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** True when running inside the installed Android app (Capacitor). */
export const isNative = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const webVibrate = (pattern: number | number[]) => {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
};

/** Light haptic tick for every press. */
export function tapHaptic(): void {
  if (isNative()) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
  else webVibrate(12);
}

/** Gentle vibration when a round is completed. */
export function roundHaptic(): void {
  if (isNative()) {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
    void Haptics.vibrate({ duration: 180 }).catch(() => undefined);
  } else webVibrate([70, 50, 140]);
}

/** Longer celebration for the 100,000 achievement. */
export function cycleHaptic(): void {
  if (isNative()) void Haptics.vibrate({ duration: 600 }).catch(() => undefined);
  else webVibrate([120, 60, 120, 60, 300]);
}

/* ----------------------------------------------------------------- sound */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Call from a user gesture so Android WebView allows audio later. */
export function unlockAudio(): void {
  const c = audio();
  if (c && c.state === "suspended") void c.resume().catch(() => undefined);
}

/** Synthesised, fully offline completion chime. */
export function playChime(kind: "chime" | "bell" = "chime"): void {
  const c = audio();
  if (!c) return;
  if (c.state === "suspended") void c.resume().catch(() => undefined);
  const t0 = c.currentTime + 0.01;
  const notes = kind === "chime" ? [880, 1174.66, 1567.98] : [659.25, 987.77, 1318.5];
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = f;
    const start = t0 + i * 0.13;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + (kind === "bell" ? 1.8 : 1.1));
    o.connect(g).connect(c.destination);
    o.start(start);
    o.stop(start + 2);
  });
}
