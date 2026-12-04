import { useEffect, useRef } from "react";

/** LIFO stack so the Android back button closes the top-most layer first. */
const stack: Array<() => void> = [];

export function registerBack(fn: () => void): () => void {
  stack.push(fn);
  return () => {
    const i = stack.lastIndexOf(fn);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** Returns true when a layer consumed the back press. */
export function runBack(): boolean {
  const fn = stack[stack.length - 1];
  if (!fn) return false;
  fn();
  return true;
}

export function useBackHandler(onBack: () => void): void {
  const ref = useRef(onBack);
  useEffect(() => {
    ref.current = onBack;
  });
  useEffect(() => registerBack(() => ref.current()), []);
}
