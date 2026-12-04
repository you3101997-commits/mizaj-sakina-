"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import { LocalNotifications } from "@capacitor/local-notifications";
import { dhikrById } from "@/lib/content";
import { isNative } from "@/lib/native";
import { syncReminders } from "@/lib/reminders";
import { completedRounds, type DhikrId } from "@/lib/tasbeeh";
import { Background } from "./Background";
import { BeadRing } from "./BeadRing";
import { CelebrationDialog, ConfirmReset, CustomTarget } from "./Dialogs";
import { Icon } from "./Icon";
import {
  AppFooter,
  CounterArch,
  DhikrHeader,
  DhikrTabs,
  GearButton,
  MotivationPill,
  Tagline,
  TargetBar,
  TasbeehButton,
  TotalPill,
  roundProgress,
} from "./Parts";
import { SettingsSheet } from "./SettingsSheet";
import { runBack } from "./back";
import { useMotivation } from "./useMotivation";
import { useTasbeeh } from "./useTasbeeh";

export default function TasbeehApp() {
  const t = useTasbeeh();
  const { state, ready } = t;
  const s = state.settings;

  /* encouraging phrase: new one on app start, finished round, dhikr switch and tap */
  const { message, next: nextMessage } = useMotivation();
  const { switchDhikr } = t;
  const onSwitch = useCallback(
    (id: DhikrId) => {
      switchDhikr(id);
      nextMessage();
    },
    [switchDhikr, nextMessage],
  );
  const celebrationId = t.celebration?.id;
  useEffect(() => {
    if (celebrationId) nextMessage();
  }, [celebrationId, nextMessage]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const openCustom = useCallback(() => setCustomOpen(true), []);
  const closeCustom = useCallback(() => setCustomOpen(false), []);
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);
  const askReset = useCallback(() => setConfirmOpen(true), []);

  const { patchSettings } = t;
  const setView = useCallback((v: "main" | "beads") => patchSettings({ view: v }), [patchSettings]);

  /* Real viewport height (works on old WebViews and mobile browsers) */
  useEffect(() => {
    const set = () => {
      if (document.activeElement?.tagName === "INPUT") return; // keep layout while the keyboard is open
      document.documentElement.style.setProperty("--vh", `${window.innerHeight / 100}px`);
    };
    set();
    window.addEventListener("resize", set);
    window.addEventListener("orientationchange", set);
    return () => {
      window.removeEventListener("resize", set);
      window.removeEventListener("orientationchange", set);
    };
  }, []);

  /* Theme colour for the status bar / PWA chrome */
  useEffect(() => {
    document.documentElement.dataset.theme = s.theme;
  }, [s.theme]);

  /* Reminder scheduling: rebuild whenever the schedule changes and when the app opens */
  const remindersKey = JSON.stringify(s.reminders);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void syncReminders(s.reminders), 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, remindersKey]);

  /* Service worker (offline PWA) — not needed inside the native shell */
  useEffect(() => {
    if (isNative() || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  /* Android: hardware back button, resume, notification taps */
  const viewRef = useRef(s.view);
  const remRef = useRef(s.reminders);
  useEffect(() => {
    viewRef.current = s.view;
    remRef.current = s.reminders;
  });
  useEffect(() => {
    if (!isNative()) return;
    const handles: Array<Promise<{ remove: () => Promise<void> }>> = [];
    handles.push(
      CapApp.addListener("backButton", () => {
        if (runBack()) return;
        if (viewRef.current === "beads") setView("main");
        else void CapApp.exitApp();
      }),
    );
    handles.push(
      CapApp.addListener("appStateChange", ({ isActive }) => {
        if (isActive) void syncReminders(remRef.current);
      }),
    );
    handles.push(
      LocalNotifications.addListener("localNotificationActionPerformed", () => {
        setSettingsOpen(false);
      }),
    );
    return () => {
      handles.forEach((h) => void h.then((x) => x.remove()).catch(() => undefined));
    };
  }, [setView]);

  const lifetime = useMemo(() => {
    const out = {} as Record<DhikrId, number>;
    (Object.keys(state.stats) as DhikrId[]).forEach((k) => (out[k] = state.stats[k].lifetime));
    return out;
  }, [state.stats]);

  if (!ready) return <div className="splash" aria-label="جارٍ التحميل" />;

  const rounds = completedRounds(state.dhikrTotal, state.roundTarget);
  const pct = roundProgress(state);
  const info = dhikrById(state.activeDhikr);
  const beadCount = Math.min(state.roundTarget, 33);
  const lit = Math.floor((state.roundCount / state.roundTarget) * beadCount);

  return (
    <div className="app" data-theme={s.theme} data-view={s.view}>
      <Background theme={s.theme} background={s.background} />

      {s.view === "main" ? (
        <main className="screen">
          <header className="topbar">
            <TotalPill grandTotal={state.grandTotal} />
            <GearButton onClick={openSettings} />
          </header>

          <DhikrHeader active={state.activeDhikr} lifetime={lifetime} onSelect={onSwitch} />
          <Tagline />
          <DhikrTabs active={state.activeDhikr} onSelect={onSwitch} />

          <section className="stage">
            <div className="counter-block">
              <CounterArch value={state.dhikrTotal} />
              <div className="pill round-pill" dir="ltr">
                <span className="rp-num">
                  {state.roundCount} / {state.roundTarget}
                </span>
                <button className="rp-reset" onClick={askReset} aria-label="إعادة تعيين الجلسة">
                  <Icon name="refresh" size={30} />
                </button>
              </div>
              <div className="pill trophy-pill" dir="ltr">
                <Icon name="trophy" size={28} className="gold-icon" />
                <span dir="rtl">اللفات المكتملة : {rounds}</span>
              </div>
            </div>

            <div className="btn-zone">
              <BeadRing className="garland" count={18} rotation={state.grandTotal * 20} />
              <TasbeehButton onTap={t.tap} />
            </div>
          </section>

          <MotivationPill message={message} onNext={nextMessage} />
          <TargetBar target={state.roundTarget} onPick={t.setTarget} onCustom={openCustom} />
          <AppFooter />
        </main>
      ) : (
        <main className="screen beads-screen">
          <header className="topbar">
            <TotalPill grandTotal={state.grandTotal} />
            <div className="top-actions">
              <button className="round-btn" onClick={() => setView("main")} aria-label="الشاشة الرئيسية">
                <Icon name="home" size={26} className="gold-icon" />
              </button>
              <GearButton onClick={openSettings} />
            </div>
          </header>

          <DhikrHeader active={state.activeDhikr} lifetime={lifetime} onSelect={onSwitch} />
          <Tagline />

          <section className="ring-zone">
            <div className="ring-box">
              <BeadRing className="ring-svg" count={beadCount} lit={lit} />
              <div
                className="ring-center"
                onPointerDown={(e) => {
                  e.preventDefault();
                  t.tap();
                }}
                role="button"
                tabIndex={0}
                aria-label="اضغط للذكر"
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && (e.preventDefault(), t.tap())}
              >
                <span className="ring-num">{state.roundCount}</span>
                <span className="ring-of">من {state.roundTarget}</span>
                <span className="ring-total">المجموع {state.dhikrTotal}</span>
              </div>
            </div>
          </section>

          <div className="ctrl-row" dir="ltr">
            <button className="ctrl-circle" onClick={t.undo} aria-label="تراجع عن عدّة" disabled={state.dhikrTotal === 0}>
              <Icon name="minus" size={34} />
            </button>
            <button className="ctrl-reset" onClick={askReset} dir="rtl">
              <span>إعادة العد</span>
              <Icon name="refresh" size={26} />
            </button>
            <button
              className="ctrl-circle plus"
              aria-label="اضغط للذكر"
              onPointerDown={(e) => {
                e.preventDefault();
                t.tap();
              }}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && (e.preventDefault(), t.tap())}
            >
              <Icon name="plus" size={36} />
            </button>
          </div>

          <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} dir="ltr">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <span>{pct}%</span>
          </div>

          <MotivationPill message={message} onNext={nextMessage} />
          <div className="virtue-line">{info.virtue}</div>
          <div className="pill trophy-pill slim" dir="ltr">
            <Icon name="trophy" size={24} className="gold-icon" />
            <span dir="rtl">اللفات المكتملة : {rounds}</span>
          </div>
          <AppFooter />
        </main>
      )}

      {settingsOpen && (
        <SettingsSheet
          state={state}
          onClose={closeSettings}
          onPatch={t.patchSettings}
          onReminders={t.patchReminders}
          onResetSession={askReset}
        />
      )}
      {customOpen && <CustomTarget current={state.roundTarget} onSave={t.setTarget} onClose={closeCustom} />}
      {confirmOpen && <ConfirmReset onConfirm={t.resetSession} onClose={closeConfirm} />}
      {t.celebration && <CelebrationDialog data={t.celebration} onClose={t.dismissCelebration} />}
    </div>
  );
}
