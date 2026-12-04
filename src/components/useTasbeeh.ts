"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cycleHaptic, playChime, roundHaptic, tapHaptic, unlockAudio } from "@/lib/native";
import {
  applyResetSession,
  applySwitch,
  applyTap,
  applyTarget,
  applyUndo,
  completedRounds,
  defaultState,
  loadState,
  saveState,
  type AppState,
  type DhikrId,
  type ReminderSettings,
  type Settings,
} from "@/lib/tasbeeh";

export interface Celebration {
  kind: "round" | "cycle";
  rounds: number;
  cycle: number;
  id: number;
}

export function useTasbeeh() {
  const [state, setState] = useState<AppState>(defaultState);
  const [ready, setReady] = useState(false);
  const [celebration, setCelebration] = useState<Celebration | null>(null);

  const ref = useRef<AppState>(state);
  const readyRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const celebId = useRef(0);

  const commit = useCallback((next: AppState) => {
    ref.current = next;
    setState(next);
  }, []);

  /* load persisted state once on the client */
  useEffect(() => {
    const loaded = loadState();
    commit(loaded);
    readyRef.current = true;
    setReady(true);
  }, [commit]);

  /* auto-save: throttled trailing write + flush when the app leaves the screen */
  useEffect(() => {
    if (!ready) return;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      saveState(ref.current);
    }, 350);
  }, [state, ready]);

  useEffect(() => {
    const flush = () => {
      if (readyRef.current) saveState(ref.current);
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      flush();
    };
  }, []);

  /** Main button press — updates state synchronously, feedback is fire-and-forget. */
  const tap = useCallback(() => {
    unlockAudio();
    const res = applyTap(ref.current);
    commit(res.state);
    const s = res.state.settings;
    if (s.vibration) {
      if (res.cycleDone) cycleHaptic();
      else if (res.roundDone) roundHaptic();
      else tapHaptic();
    }
    if (res.roundDone || res.cycleDone) {
      if (s.sound) playChime(res.cycleDone ? "bell" : "chime");
      celebId.current += 1;
      setCelebration({
        kind: res.cycleDone ? "cycle" : "round",
        rounds: completedRounds(res.state.dhikrTotal, res.state.roundTarget),
        cycle: res.state.cycles.length,
        id: celebId.current,
      });
    }
  }, [commit]);

  const undo = useCallback(() => commit(applyUndo(ref.current)), [commit]);
  const switchDhikr = useCallback((id: DhikrId) => commit(applySwitch(ref.current, id)), [commit]);
  const resetSession = useCallback(() => commit(applyResetSession(ref.current)), [commit]);
  const setTarget = useCallback((n: number) => commit(applyTarget(ref.current, n)), [commit]);

  const patchSettings = useCallback(
    (p: Partial<Omit<Settings, "reminders">>) => {
      const cur = ref.current;
      commit({ ...cur, settings: { ...cur.settings, ...p } });
    },
    [commit],
  );

  const patchReminders = useCallback(
    (p: Partial<ReminderSettings>) => {
      const cur = ref.current;
      commit({ ...cur, settings: { ...cur.settings, reminders: { ...cur.settings.reminders, ...p } } });
    },
    [commit],
  );

  const dismissCelebration = useCallback(() => setCelebration(null), []);

  return {
    state,
    ready,
    celebration,
    dismissCelebration,
    tap,
    undo,
    switchDhikr,
    resetSession,
    setTarget,
    patchSettings,
    patchReminders,
  };
}
