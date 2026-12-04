"use client";

import { memo, useEffect } from "react";
import type { BackgroundId, ThemeId } from "@/lib/tasbeeh";

/* Procedural tiles (no network, no files) ----------------------------- */

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function starTile(seed: number, n: number, size: number): string {
  const r = rng(seed);
  let c = "";
  for (let i = 0; i < n; i++) {
    const x = (r() * size).toFixed(1);
    const y = (r() * size).toFixed(1);
    const rad = (0.5 + r() * 1.6).toFixed(2);
    const o = (0.45 + r() * 0.55).toFixed(2);
    c += `<circle cx='${x}' cy='${y}' r='${rad}' fill='white' fill-opacity='${o}'/>`;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${c}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const GEOMETRIC = (() => {
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' width='84' height='84' viewBox='0 0 84 84'>" +
    "<g fill='none' stroke='#e8c25a' stroke-opacity='.3' stroke-width='1.1'>" +
    "<rect x='16' y='16' width='52' height='52'/>" +
    "<rect x='16' y='16' width='52' height='52' transform='rotate(45 42 42)'/>" +
    "<circle cx='42' cy='42' r='13'/>" +
    "<circle cx='42' cy='42' r='26'/>" +
    "<path d='M0 0L16 16M84 0L68 16M0 84L16 68M84 84L68 68M42 0V16M42 84V68M0 42H16M84 42H68'/>" +
    "<circle cx='0' cy='0' r='13'/><circle cx='84' cy='0' r='13'/><circle cx='0' cy='84' r='13'/><circle cx='84' cy='84' r='13'/>" +
    "</g></svg>";
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

const STARS_A = starTile(7, 46, 360);
const STARS_B = starTile(99, 30, 300);

const IMAGES = [
  "scene-purple",
  "scene-green",
  "scene-dark",
  "scene-blue",
  "scene-rose",
  "scene-classic",
  "haram",
  "wood",
];

interface Props {
  theme: ThemeId;
  background: BackgroundId;
}

export const Background = memo(function Background({ theme, background }: Props) {
  /* warm the cache so switching backgrounds is instant */
  useEffect(() => {
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const run = () => IMAGES.forEach((n) => (new Image().src = `/img/${n}.jpg`));
    if (idle) idle(run);
    else setTimeout(run, 800);
  }, []);

  return (
    <div className="bg" data-bg={background} aria-hidden="true">
      <div className="bg-base" />
      {background === "scene" && (
        <div className="bg-img" style={{ backgroundImage: `url(/img/scene-${theme}.jpg)` }} />
      )}
      {background === "haram" && <div className="bg-img faded" style={{ backgroundImage: "url(/img/haram.jpg)" }} />}
      {background === "wood" && <div className="bg-img wood" style={{ backgroundImage: "url(/img/wood.jpg)" }} />}
      {background === "geometric" && <div className="bg-pattern" style={{ backgroundImage: GEOMETRIC }} />}
      {background === "stars" && (
        <>
          <div className="bg-sky" />
          <div className="bg-stars" style={{ backgroundImage: STARS_A }} />
          <div className="bg-stars twinkle" style={{ backgroundImage: STARS_B }} />
          <svg className="bg-moon" viewBox="0 0 100 100">
            <defs>
              <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#fff7d0" stopOpacity=".55" />
                <stop offset="1" stopColor="#fff7d0" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="48" fill="url(#moonGlow)" />
            <path d="M58 20a30 30 0 1 0 0 60 24 24 0 1 1 0-60z" fill="#fff4c4" />
          </svg>
        </>
      )}
      <div className="bg-scrim" />
    </div>
  );
});
