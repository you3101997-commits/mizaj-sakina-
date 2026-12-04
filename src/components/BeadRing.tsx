import { memo, useId } from "react";

interface Props {
  count: number;
  /** number of lit beads (beads view); undefined = all lit (garland around the button) */
  lit?: number;
  radius?: number;
  maxBead?: number;
  rotation?: number;
  className?: string;
}

/**
 * Glossy bead ring with a golden tassel, coloured by the active theme (CSS vars).
 * viewBox: 400 x 470, ring centre at (200,200).
 */
export const BeadRing = memo(function BeadRing({
  count,
  lit,
  radius = 150,
  maxBead = 26,
  rotation = 0,
  className,
}: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const n = Math.max(1, count);
  const beadR = Math.min(maxBead, ((Math.PI * radius) / n) * 0.96);
  const beads = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = 200 + radius * Math.cos(a);
    const y = 200 + radius * Math.sin(a);
    const on = lit === undefined || i < lit;
    beads.push(
      <g key={i} opacity={on ? 1 : 0.42}>
        <circle cx={x} cy={y} r={beadR} fill={`url(#bead-${uid})`} />
        <ellipse
          cx={x - beadR * 0.3}
          cy={y - beadR * 0.38}
          rx={beadR * 0.34}
          ry={beadR * 0.2}
          fill="#fff"
          fillOpacity={on ? 0.75 : 0.4}
          transform={`rotate(-30 ${x - beadR * 0.3} ${y - beadR * 0.38})`}
        />
      </g>,
    );
  }
  const ty = 200 + radius + beadR;
  return (
    <svg className={className} viewBox="0 0 400 470" aria-hidden="true">
      <defs>
        <radialGradient id={`bead-${uid}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" style={{ stopColor: "var(--bead-1)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--bead-2)" }} />
          <stop offset="1" style={{ stopColor: "var(--bead-3)" }} />
        </radialGradient>
        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset="0.5" stopColor="#e2a82c" />
          <stop offset="1" stopColor="#a8741a" />
        </linearGradient>
      </defs>
      <g
        style={{
          transform: `rotate(${rotation}deg)`,
          transformOrigin: "200px 200px",
          transition: "transform .18s ease-out",
        }}
      >
        <circle cx="200" cy="200" r={radius} fill="none" stroke="#c9992b" strokeWidth="2" strokeOpacity=".7" />
        {beads}
      </g>
      {/* guru bead + tassel */}
      <g transform="rotate(-28 200 200)">
        <circle cx="200" cy={ty + 4} r="15" fill={`url(#gold-${uid})`} />
        <ellipse cx="195" cy={ty - 1} rx="5" ry="3" fill="#fff" fillOpacity=".7" />
        <rect x="193" y={ty + 17} width="14" height="9" rx="3" fill={`url(#gold-${uid})`} />
        <path
          d={`M193 ${ty + 26} L207 ${ty + 26} L218 ${ty + 78} Q200 ${ty + 86} 182 ${ty + 78} Z`}
          fill={`url(#gold-${uid})`}
        />
        <g stroke="#7a4f10" strokeOpacity=".45" strokeWidth="1.2">
          <path d={`M196 ${ty + 30} L190 ${ty + 80}`} />
          <path d={`M200 ${ty + 30} L200 ${ty + 82}`} />
          <path d={`M204 ${ty + 30} L210 ${ty + 80}`} />
        </g>
      </g>
    </svg>
  );
});
