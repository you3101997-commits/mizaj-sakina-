/**
 * Smart Digital Tasbeeh — core model.
 * Everything here is pure (no React) so the counting rules are easy to verify.
 */

export const CYCLE_GOAL = 100000;
export const MAX_TARGET = 100000;
export const PRESET_TARGETS = [10, 33, 99, 100] as const;

export const DHIKR_IDS = ["subhan", "hamd", "akbar", "tahlil", "istighfar", "salawat"] as const;
export type DhikrId = (typeof DHIKR_IDS)[number];

export const THEME_IDS = ["classic", "green", "purple", "blue", "dark", "rose"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const BACKGROUND_IDS = ["scene", "haram", "stars", "geometric", "clean", "wood"] as const;
export type BackgroundId = (typeof BACKGROUND_IDS)[number];

export type ViewMode = "main" | "beads";
export type ReminderSound = "chime" | "bell" | "default";

export interface DhikrStat {
  lifetime: number;
  lastSession: number;
  bestSession: number;
  sessions: number;
}

export interface CycleRecord {
  cycle: number;
  completedAt: number;
}

export interface ReminderSettings {
  enabled: boolean;
  morningEnabled: boolean;
  morningTime: string;
  eveningEnabled: boolean;
  eveningTime: string;
  intervalEnabled: boolean;
  intervalMinutes: number;
  windowStart: string;
  windowEnd: string;
  sound: ReminderSound;
}

export interface Settings {
  theme: ThemeId;
  background: BackgroundId;
  vibration: boolean;
  sound: boolean;
  autoSave: boolean;
  view: ViewMode;
  reminders: ReminderSettings;
}

export interface AppState {
  v: 1;
  activeDhikr: DhikrId;
  /** dhikrTotal — the big number. Resets only on dhikr switch / manual session reset. */
  dhikrTotal: number;
  /** roundCount — progress inside the current round. */
  roundCount: number;
  /** roundTarget — 10 / 33 / 99 / 100 / custom. */
  roundTarget: number;
  /** grandTotal — permanent counter towards 100,000. */
  grandTotal: number;
  cycles: CycleRecord[];
  stats: Record<DhikrId, DhikrStat>;
  settings: Settings;
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  morningEnabled: true,
  morningTime: "06:00",
  eveningEnabled: true,
  eveningTime: "18:00",
  intervalEnabled: false,
  intervalMinutes: 120,
  windowStart: "08:00",
  windowEnd: "22:00",
  sound: "chime",
};

const emptyStat = (): DhikrStat => ({ lifetime: 0, lastSession: 0, bestSession: 0, sessions: 0 });

export function defaultState(): AppState {
  return {
    v: 1,
    activeDhikr: "subhan",
    dhikrTotal: 0,
    roundCount: 0,
    roundTarget: 10,
    grandTotal: 0,
    cycles: [],
    stats: {
      subhan: emptyStat(),
      hamd: emptyStat(),
      akbar: emptyStat(),
      tahlil: emptyStat(),
      istighfar: emptyStat(),
      salawat: emptyStat(),
    },
    settings: {
      theme: "purple",
      background: "scene",
      vibration: true,
      sound: true,
      autoSave: true,
      view: "main",
      reminders: { ...DEFAULT_REMINDERS },
    },
  };
}

/* ---------------------------------------------------------------- logic */

/** completedRounds = floor(dhikrTotal / roundTarget) */
export function completedRounds(dhikrTotal: number, roundTarget: number): number {
  return Math.floor(dhikrTotal / Math.max(1, roundTarget));
}

export interface TapResult {
  state: AppState;
  roundDone: boolean;
  cycleDone: boolean;
}

/** One press of the main Tasbeeh button. */
export function applyTap(s: AppState): TapResult {
  const id = s.activeDhikr;
  const stat = s.stats[id];

  let roundCount = s.roundCount + 1;
  let roundDone = false;
  if (roundCount >= s.roundTarget) {
    roundCount = 0;
    roundDone = true;
  }

  let grandTotal = s.grandTotal + 1;
  let cycleDone = false;
  let cycles = s.cycles;
  if (grandTotal >= CYCLE_GOAL) {
    grandTotal = 0;
    cycleDone = true;
    cycles = [...cycles, { cycle: cycles.length + 1, completedAt: Date.now() }];
  }

  return {
    state: {
      ...s,
      dhikrTotal: s.dhikrTotal + 1,
      roundCount,
      grandTotal,
      cycles,
      stats: { ...s.stats, [id]: { ...stat, lifetime: stat.lifetime + 1 } },
    },
    roundDone,
    cycleDone,
  };
}

/** Undo one accidental press (the "−" button of the beads view). */
export function applyUndo(s: AppState): AppState {
  if (s.dhikrTotal <= 0) return s;
  const id = s.activeDhikr;
  const stat = s.stats[id];
  return {
    ...s,
    dhikrTotal: s.dhikrTotal - 1,
    roundCount: s.roundCount > 0 ? s.roundCount - 1 : Math.max(0, s.roundTarget - 1),
    grandTotal: s.grandTotal > 0 ? s.grandTotal - 1 : s.grandTotal,
    stats: { ...s.stats, [id]: { ...stat, lifetime: Math.max(0, stat.lifetime - 1) } },
  };
}

/** Store the finished session of the active dhikr in its history. */
function closeSession(s: AppState): Record<DhikrId, DhikrStat> {
  if (s.dhikrTotal <= 0) return s.stats;
  const stat = s.stats[s.activeDhikr];
  return {
    ...s.stats,
    [s.activeDhikr]: {
      ...stat,
      lastSession: s.dhikrTotal,
      bestSession: Math.max(stat.bestSession, s.dhikrTotal),
      sessions: stat.sessions + 1,
    },
  };
}

/** Switching dhikr: session + round counters restart, grandTotal is untouched. */
export function applySwitch(s: AppState, id: DhikrId): AppState {
  if (id === s.activeDhikr) return s;
  return { ...s, stats: closeSession(s), activeDhikr: id, dhikrTotal: 0, roundCount: 0 };
}

/** Manual "reset session" (after confirmation). grandTotal is untouched. */
export function applyResetSession(s: AppState): AppState {
  return { ...s, stats: closeSession(s), dhikrTotal: 0, roundCount: 0 };
}

/** Changing the target never touches dhikrTotal or grandTotal. */
export function applyTarget(s: AppState, target: number): AppState {
  const t = Math.min(MAX_TARGET, Math.max(1, Math.floor(target)));
  return { ...s, roundTarget: t, roundCount: s.roundCount >= t ? s.roundCount % t : s.roundCount };
}

/* -------------------------------------------------------------- storage */

const KEY = "smart-tasbeeh:v1";

const num = (v: unknown, def: number, min: number, max: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : def;
const bool = (v: unknown, def: boolean): boolean => (typeof v === "boolean" ? v : def);
function oneOf<T extends string>(v: unknown, list: readonly T[], def: T): T {
  return typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : def;
}
const time = (v: unknown, def: string): string =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : def;

function rec(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}

export function sanitize(raw: unknown): AppState {
  const d = defaultState();
  const r = rec(raw);
  const st = rec(r.settings);
  const rm = rec(st.reminders);
  const stats = rec(r.stats);

  const outStats = { ...d.stats };
  for (const id of DHIKR_IDS) {
    const x = rec(stats[id]);
    outStats[id] = {
      lifetime: num(x.lifetime, 0, 0, 1e12),
      lastSession: num(x.lastSession, 0, 0, 1e12),
      bestSession: num(x.bestSession, 0, 0, 1e12),
      sessions: num(x.sessions, 0, 0, 1e9),
    };
  }

  const cycles: CycleRecord[] = Array.isArray(r.cycles)
    ? r.cycles
        .map((c, i) => {
          const o = rec(c);
          return { cycle: num(o.cycle, i + 1, 1, 1e6), completedAt: num(o.completedAt, 0, 0, 8.64e15) };
        })
        .slice(-500)
    : [];

  const roundTarget = num(r.roundTarget, d.roundTarget, 1, MAX_TARGET);

  return {
    v: 1,
    activeDhikr: oneOf(r.activeDhikr, DHIKR_IDS, d.activeDhikr),
    dhikrTotal: num(r.dhikrTotal, 0, 0, 1e12),
    roundCount: Math.min(num(r.roundCount, 0, 0, MAX_TARGET), roundTarget - 1),
    roundTarget,
    grandTotal: num(r.grandTotal, 0, 0, CYCLE_GOAL - 1),
    cycles,
    stats: outStats,
    settings: {
      theme: oneOf(st.theme, THEME_IDS, d.settings.theme),
      background: oneOf(st.background, BACKGROUND_IDS, d.settings.background),
      vibration: bool(st.vibration, true),
      sound: bool(st.sound, true),
      autoSave: bool(st.autoSave, true),
      view: oneOf(st.view, ["main", "beads"] as const, "main"),
      reminders: {
        enabled: bool(rm.enabled, DEFAULT_REMINDERS.enabled),
        morningEnabled: bool(rm.morningEnabled, DEFAULT_REMINDERS.morningEnabled),
        morningTime: time(rm.morningTime, DEFAULT_REMINDERS.morningTime),
        eveningEnabled: bool(rm.eveningEnabled, DEFAULT_REMINDERS.eveningEnabled),
        eveningTime: time(rm.eveningTime, DEFAULT_REMINDERS.eveningTime),
        intervalEnabled: bool(rm.intervalEnabled, DEFAULT_REMINDERS.intervalEnabled),
        intervalMinutes: num(rm.intervalMinutes, DEFAULT_REMINDERS.intervalMinutes, 15, 720),
        windowStart: time(rm.windowStart, DEFAULT_REMINDERS.windowStart),
        windowEnd: time(rm.windowEnd, DEFAULT_REMINDERS.windowEnd),
        sound: oneOf(rm.sound, ["chime", "bell", "default"] as const, "chime"),
      },
    },
  };
}

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? sanitize(JSON.parse(raw)) : defaultState();
  } catch {
    return defaultState();
  }
}

/**
 * Settings, grandTotal, cycles and per-dhikr history are always stored.
 * The live session (dhikrTotal / roundCount) is stored only while "auto save" is on.
 */
export function saveState(s: AppState): void {
  try {
    const out = s.settings.autoSave ? s : { ...s, dhikrTotal: 0, roundCount: 0 };
    window.localStorage.setItem(KEY, JSON.stringify(out));
  } catch {
    /* storage full / unavailable — ignore */
  }
}

export const fmt = (n: number): string => n.toLocaleString("en-US");
