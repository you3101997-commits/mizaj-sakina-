"use client";

import { memo, useEffect, useRef, useState } from "react";
import { DHIKRS, FOOTER_CREDIT, FOOTER_LINE, TAGLINE, dhikrById } from "@/lib/content";
import { CYCLE_GOAL, PRESET_TARGETS, fmt, type AppState, type DhikrId } from "@/lib/tasbeeh";
import { Icon } from "./Icon";
import { useBackHandler } from "./back";

/* ---------------------------------------------------------------- top bar */

export const TotalPill = memo(function TotalPill({ grandTotal }: { grandTotal: number }) {
  return (
    <div className="total-pill" dir="ltr" aria-label="العداد الإجمالي">
      <Icon name="star" size={26} className="gold-icon" />
      <span>
        {fmt(grandTotal)} / {fmt(CYCLE_GOAL)}
      </span>
    </div>
  );
});

export const GearButton = memo(function GearButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="round-btn" onClick={onClick} aria-label="الإعدادات">
      <Icon name="gear" size={28} className="gold-icon" />
    </button>
  );
});

/* ------------------------------------------------------ dhikr cartouche */

const Cartouche = () => (
  <svg className="cartouche-bg" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
    <path
      d="M24 3 H276 C288 3 293 14 299 30 C293 46 288 57 276 57 H24 C12 57 7 46 1 30 C7 14 12 3 24 3Z"
      className="c-fill"
      vectorEffect="non-scaling-stroke"
    />
    <path
      d="M26 8 H274 C283 8 288 16 292 30 C288 44 283 52 274 52 H26 C17 52 12 44 8 30 C12 16 17 8 26 8Z"
      className="c-inner"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

interface HeaderProps {
  active: DhikrId;
  lifetime: Record<DhikrId, number>;
  onSelect: (id: DhikrId) => void;
}

export const DhikrHeader = memo(function DhikrHeader({ active, lifetime, onSelect }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const info = dhikrById(active);
  const long = info.title.length > 20;

  return (
    <div className="dhikr-header">
      <button className="cartouche" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox">
        <Cartouche />
        <span className={`cartouche-title${long ? " long" : ""}`}>{info.title}</span>
        <Icon name="chevron" size={30} className={`cartouche-chev${open ? " up" : ""}`} />
      </button>
      {open && (
        <MenuLayer
          active={active}
          lifetime={lifetime}
          onSelect={(id) => {
            onSelect(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
});

function MenuLayer({
  active,
  lifetime,
  onSelect,
  onClose,
}: HeaderProps & { onClose: () => void }) {
  useBackHandler(onClose);
  return (
    <>
      <div className="menu-scrim" onClick={onClose} />
      <ul className="dhikr-menu" role="listbox" aria-label="اختيار الذكر">
        {DHIKRS.map((d) => (
          <li key={d.id}>
            <button
              role="option"
              aria-selected={d.id === active}
              className={d.id === active ? "on" : ""}
              onClick={() => onSelect(d.id)}
            >
              <span className="m-title">{d.title}</span>
              <span className="m-virtue">{d.virtue}</span>
              <span className="m-count">إجمالي: {fmt(lifetime[d.id])}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export const DhikrTabs = memo(function DhikrTabs({
  active,
  onSelect,
}: {
  active: DhikrId;
  onSelect: (id: DhikrId) => void;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  useEffect(() => {
    refs.current[active]?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [active]);
  return (
    <nav className="tabs" aria-label="الأذكار">
      {DHIKRS.map((d) => (
        <button
          key={d.id}
          ref={(el) => {
            refs.current[d.id] = el;
          }}
          className={`tab${d.id === active ? " on" : ""}`}
          onClick={() => onSelect(d.id)}
          aria-pressed={d.id === active}
        >
          {d.tab}
        </button>
      ))}
    </nav>
  );
});

/* --------------------------------------------------------- counter arch */

const ARCH =
  "M150 4 C168 30 205 38 238 50 C270 62 292 80 292 112 L292 192 Q292 226 258 226 L42 226 Q8 226 8 192 L8 112 C8 80 30 62 62 50 C95 38 132 30 150 4Z";

export const CounterArch = memo(function CounterArch({ value }: { value: number }) {
  const num = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    num.current?.animate([{ transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 130, easing: "ease-out" });
  }, [value]);
  const digits = String(value).length;
  const size = digits <= 3 ? 1 : digits === 4 ? 0.86 : digits === 5 ? 0.72 : 0.58;
  return (
    <div className="arch" role="status" aria-live="off" aria-label={`العداد ${value}`}>
      <svg viewBox="0 0 300 232" className="arch-bg" aria-hidden="true">
        <defs>
          <linearGradient id="archGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff0a8" />
            <stop offset="0.5" stopColor="#e6ac2f" />
            <stop offset="1" stopColor="#b57a1c" />
          </linearGradient>
        </defs>
        <path d={ARCH} className="arch-fill" />
        <path d={ARCH} className="arch-line" stroke="url(#archGold)" />
        <path
          d={ARCH}
          className="arch-line inner"
          stroke="url(#archGold)"
          transform="translate(150 118) scale(.94) translate(-150 -118)"
        />
        <g className="arch-sparkles">
          <circle cx="120" cy="50" r="1.6" />
          <circle cx="188" cy="62" r="1.2" />
          <circle cx="70" cy="110" r="1.4" />
          <circle cx="236" cy="96" r="1.6" />
          <circle cx="210" cy="30" r="1" />
        </g>
      </svg>
      <span ref={num} className="arch-num" style={{ fontSize: `calc(var(--num-size) * ${size})` }}>
        {value}
      </span>
    </div>
  );
});

/* -------------------------------------------------------- tasbeeh button */

export const TasbeehButton = memo(function TasbeehButton({ onTap }: { onTap: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  const pulse = useRef<HTMLSpanElement>(null);

  const press = () => {
    onTap();
    btn.current?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(.93)" }, { transform: "scale(1)" }],
      { duration: 150, easing: "ease-out" },
    );
    pulse.current?.animate(
      [
        { transform: "scale(.92)", opacity: 0.6 },
        { transform: "scale(1.38)", opacity: 0 },
      ],
      { duration: 460, easing: "ease-out" },
    );
  };

  return (
    <div className="tbtn-wrap">
      <span ref={pulse} className="pulse" aria-hidden="true" />
      <button
        ref={btn}
        className="tbtn"
        aria-label="اضغط للذكر"
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.preventDefault();
          press();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!e.repeat) press();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="tbtn-ring" aria-hidden="true" />
        <span className="tbtn-inner">
          <span className="tbtn-icon" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="100%" height="100%">
              {Array.from({ length: 11 }, (_, i) => {
                const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
                return <circle key={i} cx={30 + 20 * Math.cos(a)} cy={26 + 20 * Math.sin(a)} r="4.3" fill="#fff" fillOpacity=".92" />;
              })}
              <g transform="translate(26 22) scale(1.35)" fill="#fff">
                <path d="M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z" />
              </g>
            </svg>
          </span>
          <span className="tbtn-label">اضغط للذكر</span>
        </span>
      </button>
    </div>
  );
});

/* ------------------------------------------------------------ target bar */

export const TargetBar = memo(function TargetBar({
  target,
  onPick,
  onCustom,
}: {
  target: number;
  onPick: (n: number) => void;
  onCustom: () => void;
}) {
  const isPreset = (PRESET_TARGETS as readonly number[]).includes(target);
  return (
    <div className="targets" dir="ltr" role="group" aria-label="هدف اللفة">
      {PRESET_TARGETS.map((t) => (
        <button key={t} className={`target${t === target ? " on" : ""}`} onClick={() => onPick(t)}>
          {t}
        </button>
      ))}
      <button className={`target custom${!isPreset ? " on" : ""}`} onClick={onCustom} dir="rtl">
        <span>مخصص</span>
        <Icon name="edit" size={20} />
      </button>
    </div>
  );
});

/* ------------------------------------------- tagline / motivation / footer */

export const Tagline = memo(function Tagline() {
  return (
    <div className="tagline">
      <Icon name="heart" size={14} className="heart" />
      <span>{TAGLINE}</span>
      <Icon name="heart" size={14} className="heart" />
    </div>
  );
});

export const MotivationPill = memo(function MotivationPill({
  message,
  onNext,
}: {
  message: string;
  onNext: () => void;
}) {
  return (
    <button key={message} className="motiv" onClick={onNext} aria-live="polite" aria-label={`عبارة تحفيزية: ${message}`}>
      <Icon name="heart" size={18} className="heart" />
      <span>{message}</span>
    </button>
  );
});

export const AppFooter = memo(function AppFooter() {
  return (
    <footer className="app-footer">
      <div>{FOOTER_LINE}</div>
      <div className="credit">{FOOTER_CREDIT}</div>
    </footer>
  );
});

/* ---------------------------------------------------------- shared bits */

export function roundProgress(state: AppState): number {
  return Math.min(100, Math.round((state.roundCount / state.roundTarget) * 100));
}
