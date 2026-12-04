"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BACKGROUNDS, DHIKRS, INTERVAL_OPTIONS, SOUND_OPTIONS, THEMES } from "@/lib/content";
import { isNative, playChime } from "@/lib/native";
import {
  exactAlarmStatus,
  notificationPermission,
  openExactAlarmSettings,
  requestNotificationPermission,
  sendTestNotification,
  type PermissionStatus,
} from "@/lib/reminders";
import {
  CYCLE_GOAL,
  fmt,
  type AppState,
  type BackgroundId,
  type ReminderSettings,
  type ReminderSound,
  type Settings,
  type ThemeId,
  type ViewMode,
} from "@/lib/tasbeeh";
import { Icon, type IconName } from "./Icon";
import { useBackHandler } from "./back";
import { AppFooter } from "./Parts";

interface Props {
  state: AppState;
  onClose: () => void;
  onPatch: (p: Partial<Omit<Settings, "reminders">>) => void;
  onReminders: (p: Partial<ReminderSettings>) => void;
  onResetSession: () => void;
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={`switch${on ? " on" : ""}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function Row({ icon, label, hint, children }: { icon?: IconName; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="row">
      <div className="row-label">
        {icon && <Icon name={icon} size={24} className="gold-icon" />}
        <div>
          <div>{label}</div>
          {hint && <small>{hint}</small>}
        </div>
      </div>
      {children}
    </div>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="sec-head">
      <span>{title}</span>
      <Icon name={icon} size={26} className="gold-icon" />
      {children}
    </div>
  );
}

function ThemeThumb({ t }: { t: (typeof THEMES)[number] }) {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id={`ts-${t.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sky[0]} />
          <stop offset="1" stopColor={t.sky[1]} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#ts-${t.id})`} />
      <circle cx="48" cy="14" r="5" fill={t.accent} fillOpacity=".9" />
      <g fill={t.mosque}>
        <rect x="14" y="34" width="36" height="22" />
        <path d="M20 34a12 12 0 0 1 24 0z" />
        <rect x="9" y="24" width="4" height="32" />
        <rect x="51" y="24" width="4" height="32" />
        <path d="M9 24l2-6 2 6zM51 24l2-6 2 6z" />
      </g>
      <rect x="28" y="44" width="8" height="12" rx="4" fill={t.sky[0]} fillOpacity=".75" />
    </svg>
  );
}

function BgThumb({ id, theme }: { id: BackgroundId; theme: ThemeId }) {
  if (id === "scene") return <img src={`/img/th-scene-${theme}.jpg`} alt="" loading="lazy" />;
  if (id === "haram") return <img src="/img/th-haram.jpg" alt="" loading="lazy" />;
  if (id === "wood") return <img src="/img/th-wood.jpg" alt="" loading="lazy" />;
  return <span className={`th-css ${id}`} />;
}

const fmtDate = (ts: number) => {
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { year: "numeric", month: "long", day: "numeric" }).format(ts);
  } catch {
    return new Date(ts).toLocaleDateString();
  }
};

export function SettingsSheet({ state, onClose, onPatch, onReminders, onResetSession }: Props) {
  const s = state.settings;
  const r = s.reminders;
  const native = isNative();
  const [perm, setPerm] = useState<PermissionStatus>("prompt");
  const [exact, setExact] = useState<"granted" | "denied" | "n/a">("n/a");
  const [note, setNote] = useState("");

  useEffect(() => {
    void notificationPermission().then(setPerm);
    void exactAlarmStatus().then(setExact);
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  useBackHandler(onClose);

  const toggleReminders = async (v: boolean) => {
    if (v) {
      const p = perm === "granted" ? perm : await requestNotificationPermission();
      setPerm(p);
      void exactAlarmStatus().then(setExact);
    }
    onReminders({ enabled: v });
  };

  const askPermission = async () => setPerm(await requestNotificationPermission());

  const test = async () => {
    const ok = await sendTestNotification(r.sound);
    setNote(
      ok
        ? native
          ? "سيصلك الإشعار خلال ثوانٍ — يمكنك الخروج من التطبيق لتجربته."
          : "تم إرسال الإشعار."
        : "اسمح بالإشعارات أولًا.",
    );
    setTimeout(() => setNote(""), 5000);
  };

  const previewSound = (v: ReminderSound) => {
    if (v === "chime") playChime("chime");
    else if (v === "bell") playChime("bell");
  };

  return (
    <div className="overlay sheet-overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="الإعدادات">
        <header className="sheet-head">
          <button className="x-btn" onClick={onClose} aria-label="إغلاق">
            <Icon name="close" size={26} />
          </button>
          <h2>الإعدادات</h2>
        </header>

        <div className="sheet-body">
          <section className="card">
            <Section icon="palette" title="الثيمات" />
            <div className="thumb-row" dir="ltr" role="radiogroup" aria-label="الثيمات">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  role="radio"
                  aria-checked={s.theme === t.id}
                  aria-label={t.name}
                  title={t.name}
                  className={`th-circle${s.theme === t.id ? " on" : ""}`}
                  onClick={() => onPatch({ theme: t.id })}
                >
                  <ThemeThumb t={t} />
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <Section icon="image" title="الخلفيات" />
            <div className="thumb-row" dir="ltr" role="radiogroup" aria-label="الخلفيات">
              {BACKGROUNDS.map((b) => (
                <div key={b.id} className="th-col">
                  <button
                    role="radio"
                    aria-checked={s.background === b.id}
                    aria-label={b.name}
                    className={`th-square${s.background === b.id ? " on" : ""}`}
                    onClick={() => onPatch({ background: b.id })}
                  >
                    <BgThumb id={b.id} theme={s.theme} />
                  </button>
                  <small>{b.name}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="rows">
            <Row icon="vibrate" label="تفعيل الاهتزاز">
              <Toggle on={s.vibration} onChange={(v) => onPatch({ vibration: v })} label="تفعيل الاهتزاز" />
            </Row>
            <Row icon="music" label="تفعيل الصوت" hint="صوت عند إكمال كل لفة">
              <Toggle on={s.sound} onChange={(v) => onPatch({ sound: v })} label="تفعيل الصوت" />
            </Row>
            <Row icon="save" label="حفظ تلقائي للحالة" hint="عند الإيقاف يبدأ عدّاد الجلسة من الصفر عند فتح التطبيق، ويبقى الإجمالي محفوظًا">
              <Toggle on={s.autoSave} onChange={(v) => onPatch({ autoSave: v })} label="حفظ تلقائي للحالة" />
            </Row>
            <Row icon="touch" label="طريقة العرض">
              <div className="seg" role="radiogroup" aria-label="طريقة العرض">
                {(
                  [
                    ["main", "الرئيسية"],
                    ["beads", "السبحة"],
                  ] as [ViewMode, string][]
                ).map(([v, label]) => (
                  <button key={v} role="radio" aria-checked={s.view === v} className={s.view === v ? "on" : ""} onClick={() => onPatch({ view: v })}>
                    {label}
                  </button>
                ))}
              </div>
            </Row>
          </section>

          <button
            className="gold-btn wide"
            onClick={() => {
              onResetSession();
            }}
          >
            <span>إعادة تعيين الجلسة</span>
            <Icon name="refresh" size={26} />
          </button>

          <section className="card">
            <Section icon="bell" title="التذكيرات والإشعارات" />
            <Row label="تفعيل التذكيرات" hint={native ? "إشعارات أندرويد حقيقية تعمل حتى والتطبيق مغلق" : "في المتصفح تعمل التذكيرات أثناء فتح التطبيق فقط"}>
              <Toggle on={r.enabled} onChange={toggleReminders} label="تفعيل التذكيرات" />
            </Row>

            {r.enabled && (
              <>
                {perm !== "granted" && (
                  <div className="notice">
                    {perm === "denied"
                      ? "الإشعارات محظورة. فعّلها من إعدادات الهاتف ← التطبيقات ← المسبحة الذكية ← الإشعارات."
                      : perm === "unsupported"
                        ? "هذا الجهاز لا يدعم الإشعارات."
                        : "التذكيرات تحتاج إلى إذن الإشعارات."}
                    {perm === "prompt" && (
                      <button className="mini-btn" onClick={askPermission}>
                        السماح بالإشعارات
                      </button>
                    )}
                  </div>
                )}
                {native && exact === "denied" && (
                  <div className="notice">
                    لضمان وصول التذكير في موعده تمامًا اسمح بالتنبيهات الدقيقة.
                    <button className="mini-btn" onClick={() => void openExactAlarmSettings()}>
                      فتح الإعداد
                    </button>
                  </div>
                )}

                <Row label="تذكير الصباح" hint="أذكار الصباح">
                  <div className="time-wrap">
                    <input type="time" value={r.morningTime} disabled={!r.morningEnabled} onChange={(e) => e.target.value && onReminders({ morningTime: e.target.value })} aria-label="وقت تذكير الصباح" />
                    <Toggle on={r.morningEnabled} onChange={(v) => onReminders({ morningEnabled: v })} label="تذكير الصباح" />
                  </div>
                </Row>
                <Row label="تذكير المساء" hint="أذكار المساء">
                  <div className="time-wrap">
                    <input type="time" value={r.eveningTime} disabled={!r.eveningEnabled} onChange={(e) => e.target.value && onReminders({ eveningTime: e.target.value })} aria-label="وقت تذكير المساء" />
                    <Toggle on={r.eveningEnabled} onChange={(v) => onReminders({ eveningEnabled: v })} label="تذكير المساء" />
                  </div>
                </Row>
                <Row label="تذكير دوري" hint="خلال ساعات النهار التي تحددها">
                  <Toggle on={r.intervalEnabled} onChange={(v) => onReminders({ intervalEnabled: v })} label="تذكير دوري" />
                </Row>
                {r.intervalEnabled && (
                  <>
                    <Row label="الفاصل الزمني">
                      <select value={r.intervalMinutes} onChange={(e) => onReminders({ intervalMinutes: Number(e.target.value) })} aria-label="الفاصل الزمني">
                        {INTERVAL_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </Row>
                    <Row label="من الساعة">
                      <input type="time" value={r.windowStart} onChange={(e) => e.target.value && onReminders({ windowStart: e.target.value })} aria-label="بداية الفترة" />
                    </Row>
                    <Row label="إلى الساعة">
                      <input type="time" value={r.windowEnd} onChange={(e) => e.target.value && onReminders({ windowEnd: e.target.value })} aria-label="نهاية الفترة" />
                    </Row>
                  </>
                )}
                <Row label="صوت الإشعار">
                  <div className="time-wrap">
                    <select
                      value={r.sound}
                      onChange={(e) => {
                        const v = e.target.value as ReminderSound;
                        onReminders({ sound: v });
                        previewSound(v);
                      }}
                      aria-label="صوت الإشعار"
                    >
                      {SOUND_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </Row>
                <button className="ghost-btn wide" onClick={test}>
                  إرسال إشعار تجريبي
                </button>
                {note && <div className="notice ok">{note}</div>}
              </>
            )}
          </section>

          <section className="card">
            <Section icon="stats" title="السجل والإحصائيات" />
            <div className="stat-grid">
              <div>
                <b>{fmt(state.grandTotal)}</b>
                <small>من {fmt(CYCLE_GOAL)} (الدورة الحالية)</small>
              </div>
              <div>
                <b>{fmt(state.cycles.length)}</b>
                <small>دورات مكتملة (100,000)</small>
              </div>
            </div>
            {state.cycles.length > 0 && (
              <ul className="cycle-list">
                {[...state.cycles].reverse().slice(0, 6).map((c) => (
                  <li key={c.cycle}>
                    <Icon name="trophy" size={20} className="gold-icon" />
                    <span>الدورة {c.cycle}</span>
                    <small>{fmtDate(c.completedAt)}</small>
                  </li>
                ))}
              </ul>
            )}
            <table className="stat-table">
              <thead>
                <tr>
                  <th>الذكر</th>
                  <th>الإجمالي</th>
                  <th>آخر جلسة</th>
                  <th>الأفضل</th>
                </tr>
              </thead>
              <tbody>
                {DHIKRS.map((d) => {
                  const st = state.stats[d.id];
                  return (
                    <tr key={d.id}>
                      <td>{d.tab}</td>
                      <td>{fmt(st.lifetime)}</td>
                      <td>{fmt(st.lastSession)}</td>
                      <td>{fmt(st.bestSession)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="about">
            <svg viewBox="0 0 60 80" width="64" height="86" aria-hidden="true">
              <defs>
                <radialGradient id="ab" cx=".35" cy=".3" r=".8">
                  <stop offset="0" stopColor="#fff6cf" />
                  <stop offset=".6" stopColor="#e8c068" />
                  <stop offset="1" stopColor="#a8741a" />
                </radialGradient>
              </defs>
              {Array.from({ length: 12 }, (_, i) => {
                const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
                return <circle key={i} cx={30 + 22 * Math.cos(a)} cy={28 + 22 * Math.sin(a)} r="5.2" fill="url(#ab)" />;
              })}
              <path d="M26 54h8l4 22H22z" fill="#e0a82e" />
            </svg>
            <ul>
              {["عدّاد كبير لا يتصفّر إلا عند تغيير الذكر", "عدّاد اللفة مع إشعار عند الوصول", "الإجمالي الكلي حتى 100 ألف", "عدة أشكال وثيمات وخلفيات", "يعمل بدون إنترنت"].map((t) => (
                <li key={t}>
                  <span>{t}</span>
                  <Icon name="check" size={22} className="gold-icon" />
                </li>
              ))}
            </ul>
            <Icon name="heart" size={18} className="heart" />
          </section>

          <AppFooter />
        </div>
      </div>
    </div>
  );
}
