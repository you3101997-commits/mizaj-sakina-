"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CYCLE_GOAL, MAX_TARGET, fmt } from "@/lib/tasbeeh";
import type { Celebration } from "./useTasbeeh";
import { Icon } from "./Icon";
import { useBackHandler } from "./back";

function Trophy({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="trophyGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="0.5" stopColor="#f2b73a" />
          <stop offset="1" stopColor="#b9801c" />
        </linearGradient>
      </defs>
      <path
        fill="url(#trophyGold)"
        d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z"
      />
    </svg>
  );
}

function Laurel() {
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const a = Math.PI * (0.62 + t * 0.78);
    return { x: 60 + 52 * Math.cos(a), y: 60 + 52 * Math.sin(a), r: (a * 180) / Math.PI + 90 };
  });
  return (
    <svg className="laurel" viewBox="0 0 120 120" aria-hidden="true">
      {leaves.map((l, i) => (
        <ellipse key={i} cx={l.x} cy={l.y} rx="4.2" ry="10" fill="#e6b13a" transform={`rotate(${l.r} ${l.x} ${l.y})`} />
      ))}
    </svg>
  );
}

/* --------------------------------------------------- round / cycle popup */

export function CelebrationDialog({ data, onClose }: { data: Celebration; onClose: () => void }) {
  useBackHandler(onClose);
  useEffect(() => {
    if (data.kind !== "round") return;
    const t = setTimeout(onClose, 3600);
    return () => clearTimeout(t);
  }, [data.id, data.kind, onClose]);

  if (data.kind === "cycle") {
    return (
      <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="cyc-title">
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ ["--i" as string]: i }} />
          ))}
        </div>
        <div className="cele-card cycle">
          <div className="cele-star">
            <Icon name="star" size={34} className="gold-icon" />
          </div>
          <div className="cele-wreath">
            <Laurel />
            <Trophy size={78} />
            <Laurel />
          </div>
          <h2 id="cyc-title">وصلت إلى {fmt(CYCLE_GOAL)} مرة</h2>
          <p>مبارك لك هذا الإنجاز العظيم</p>
          <p className="cele-sub">أتممت الدورة رقم {data.cycle} — بدأت دورة جديدة من الصفر وحُفظ إنجازك في السجل.</p>
          <button className="gold-btn" onClick={onClose} autoFocus>
            رائع
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="celebrate-layer">
      <div className="cele-card round" role="alertdialog" aria-labelledby="rnd-title">
        <div className="cele-trophy">
          <Laurel />
          <Trophy size={84} />
          <Laurel />
        </div>
        <div className="ribbon" id="rnd-title">
          أحسنت!
        </div>
        <h3>
          لقد أكملت <b>{data.rounds}</b> لفة
        </h3>
        <p>بارك الله فيك وجعلها في ميزان حسناتك</p>
        <button className="gold-btn" onClick={onClose}>
          حسنًا
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- generic */

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useBackHandler(onClose);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmReset({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title="إعادة تعيين الجلسة" onClose={onClose}>
      <p>
        سيتم تصفير عدّاد الذكر الحالي واللفة الحالية فقط.
        <br />
        العدّاد الإجمالي لن يتغيّر.
      </p>
      <div className="dialog-actions">
        <button
          className="gold-btn"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          إعادة التعيين
        </button>
        <button className="ghost-btn" onClick={onClose}>
          إلغاء
        </button>
      </div>
    </Modal>
  );
}

export function CustomTarget({
  current,
  onSave,
  onClose,
}: {
  current: number;
  onSave: (n: number) => void;
  onClose: () => void;
}) {
  const [val, setVal] = useState(String(current));
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const submit = () => {
    const n = Number(val);
    if (!Number.isInteger(n) || n < 1 || n > MAX_TARGET) {
      setErr(`أدخل رقمًا صحيحًا بين 1 و ${fmt(MAX_TARGET)}`);
      return;
    }
    onSave(n);
    onClose();
  };
  return (
    <Modal title="هدف مخصص" onClose={onClose}>
      <p>اختر عدد الذكر في كل لفة. تغيير الهدف لا يصفّر العدّاد.</p>
      <input
        ref={input}
        className="num-input"
        inputMode="numeric"
        pattern="[0-9]*"
        dir="ltr"
        value={val}
        onChange={(e) => {
          setVal(e.target.value.replace(/[^0-9]/g, "").slice(0, 6));
          setErr("");
        }}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        aria-label="الهدف"
      />
      {err && <div className="field-err">{err}</div>}
      <div className="dialog-actions">
        <button className="gold-btn" onClick={submit}>
          حفظ
        </button>
        <button className="ghost-btn" onClick={onClose}>
          إلغاء
        </button>
      </div>
    </Modal>
  );
}
