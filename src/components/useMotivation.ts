"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MOTIVATION } from "@/lib/content";

const KEY = "smart-tasbeeh:last-msg";

/**
 * Picks the encouraging line. Uses a shuffle bag so every phrase appears once
 * before any repeats, and never repeats the previous one (also across app launches).
 */
export function useMotivation() {
  const [idx, setIdx] = useState(0);
  const bag = useRef<number[]>([]);
  const last = useRef(-1);

  const draw = useCallback((): number => {
    if (bag.current.length === 0) {
      const all = MOTIVATION.map((_, i) => i).filter((i) => i !== last.current);
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
      }
      bag.current = all;
    }
    const n = bag.current.pop() ?? 0;
    last.current = n;
    try {
      window.localStorage.setItem(KEY, String(n));
    } catch {
      /* ignore */
    }
    return n;
  }, []);

  /* a new phrase every time the app is opened */
  useEffect(() => {
    try {
      const v = Number(window.localStorage.getItem(KEY));
      if (Number.isInteger(v) && v >= 0 && v < MOTIVATION.length) last.current = v;
    } catch {
      /* ignore */
    }
    setIdx(draw());
  }, [draw]);

  const next = useCallback(() => setIdx(draw()), [draw]);

  return { message: MOTIVATION[idx] ?? MOTIVATION[0], next };
}
