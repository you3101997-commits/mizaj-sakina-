import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import { EVENING_MESSAGE, MORNING_MESSAGE, REMINDER_MESSAGES } from "./content";
import { isNative } from "./native";
import type { ReminderSettings, ReminderSound } from "./tasbeeh";

export type PermissionStatus = "granted" | "denied" | "prompt" | "unsupported";

const SMALL_ICON = "ic_stat_tasbeeh";
const CHANNELS: Record<ReminderSound, { id: string; name: string; sound?: string }> = {
  chime: { id: "tasbeeh_chime", name: "تذكير الذكر — رنين", sound: "tasbeeh_chime.wav" },
  bell: { id: "tasbeeh_bell", name: "تذكير الذكر — جرس هادئ", sound: "tasbeeh_bell.wav" },
  default: { id: "tasbeeh_default", name: "تذكير الذكر — صوت النظام" },
};

const MORNING_ID = 1001;
const EVENING_ID = 1002;
const INTERVAL_BASE = 2000;
const TEST_ID = 9000;
const MAX_INTERVAL_ITEMS = 56;

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/* ------------------------------------------------------------ permission */

export async function notificationPermission(): Promise<PermissionStatus> {
  try {
    if (isNative()) {
      const p = await LocalNotifications.checkPermissions();
      return p.display === "granted" ? "granted" : p.display === "denied" ? "denied" : "prompt";
    }
    if (typeof Notification === "undefined") return "unsupported";
    return Notification.permission === "default" ? "prompt" : Notification.permission;
  } catch {
    return "unsupported";
  }
}

export async function requestNotificationPermission(): Promise<PermissionStatus> {
  try {
    if (isNative()) {
      const p = await LocalNotifications.requestPermissions();
      return p.display === "granted" ? "granted" : p.display === "denied" ? "denied" : "prompt";
    }
    if (typeof Notification === "undefined") return "unsupported";
    const r = await Notification.requestPermission();
    return r === "default" ? "prompt" : r;
  } catch {
    return "unsupported";
  }
}

/** Android 12+: exact alarms keep reminders on time while the phone is idle. */
export async function exactAlarmStatus(): Promise<"granted" | "denied" | "n/a"> {
  if (!isNative()) return "n/a";
  try {
    const r = await LocalNotifications.checkExactNotificationSetting();
    return r.exact_alarm === "granted" ? "granted" : "denied";
  } catch {
    return "n/a";
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!isNative()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch {
    /* ignore */
  }
}

/* -------------------------------------------------------------- channels */

let channelsReady = false;
async function ensureChannels(): Promise<void> {
  if (channelsReady || !isNative()) return;
  for (const c of Object.values(CHANNELS)) {
    await LocalNotifications.createChannel({
      id: c.id,
      name: c.name,
      description: "تذكيرات الذكر والصلاة على النبي ﷺ",
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: "#C9A227",
      ...(c.sound ? { sound: c.sound } : {}),
    });
  }
  channelsReady = true;
}

/* ------------------------------------------------------ interval planner */

export function planIntervalTimes(r: ReminderSettings, now: Date = new Date(), max = MAX_INTERVAL_ITEMS): Date[] {
  const start = toMinutes(r.windowStart);
  let end = toMinutes(r.windowEnd);
  if (end <= start) end += 24 * 60; // window crosses midnight
  const step = Math.max(15, r.intervalMinutes);
  const out: Date[] = [];
  for (let day = 0; day < 8 && out.length < max; day++) {
    for (let t = start; t <= end && out.length < max; t += step) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, 0, t, 0, 0);
      if (d.getTime() > now.getTime() + 5000) out.push(d);
    }
  }
  return out;
}

/* ------------------------------------------------------- native schedule */

async function syncNative(r: ReminderSettings): Promise<void> {
  await ensureChannels();
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  }
  if (!r.enabled) return;
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== "granted") return;

  const channelId = CHANNELS[r.sound].id;
  const base = { channelId, smallIcon: SMALL_ICON, autoCancel: true, extra: { open: "tasbeeh" } };
  const items: LocalNotificationSchema[] = [];

  if (r.morningEnabled) {
    const [h, m] = r.morningTime.split(":").map(Number);
    items.push({
      id: MORNING_ID,
      ...MORNING_MESSAGE,
      ...base,
      schedule: { on: { hour: h, minute: m }, allowWhileIdle: true },
    });
  }
  if (r.eveningEnabled) {
    const [h, m] = r.eveningTime.split(":").map(Number);
    items.push({
      id: EVENING_ID,
      ...EVENING_MESSAGE,
      ...base,
      schedule: { on: { hour: h, minute: m }, allowWhileIdle: true },
    });
  }
  if (r.intervalEnabled) {
    planIntervalTimes(r).forEach((at, i) => {
      const msg = REMINDER_MESSAGES[i % REMINDER_MESSAGES.length];
      items.push({
        id: INTERVAL_BASE + i,
        ...msg,
        ...base,
        schedule: { at, allowWhileIdle: true },
      });
    });
  }
  if (items.length > 0) await LocalNotifications.schedule({ notifications: items });
}

/* ---------------------------------------------------------- web fallback */

let webTimers: number[] = [];
const clearWeb = () => {
  webTimers.forEach((t) => window.clearTimeout(t));
  webTimers = [];
};

async function webShow(title: string, body: string, tag: string): Promise<void> {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const opts = {
    body,
    tag,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    dir: "rtl" as const,
    lang: "ar",
    vibrate: [120, 60, 120],
    data: { url: "/" },
  } as NotificationOptions;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, opts);
      return;
    }
  } catch {
    /* fall through */
  }
  try {
    new Notification(title, opts);
  } catch {
    /* ignore */
  }
}

function nextDaily(hhmm: string, now: Date): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

function syncWeb(r: ReminderSettings): void {
  clearWeb();
  if (!r.enabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const now = new Date();
  const arm = (at: Date, fire: () => void) => {
    const delay = at.getTime() - Date.now();
    if (delay > 0 && delay < 2 ** 31 - 1) webTimers.push(window.setTimeout(fire, delay));
  };
  const daily = (hhmm: string, msg: { title: string; body: string }, tag: string) => {
    const tick = () => {
      void webShow(msg.title, msg.body, tag);
      arm(nextDaily(hhmm, new Date()), tick);
    };
    arm(nextDaily(hhmm, now), tick);
  };
  if (r.morningEnabled) daily(r.morningTime, MORNING_MESSAGE, "morning");
  if (r.eveningEnabled) daily(r.eveningTime, EVENING_MESSAGE, "evening");
  if (r.intervalEnabled) {
    planIntervalTimes(r, now, 24).forEach((at, i) => {
      const msg = REMINDER_MESSAGES[i % REMINDER_MESSAGES.length];
      arm(at, () => void webShow(msg.title, msg.body, "interval"));
    });
  }
}

/* ------------------------------------------------------------ public API */

/** (Re)build every scheduled reminder from the current settings. */
export async function syncReminders(r: ReminderSettings): Promise<void> {
  try {
    if (isNative()) await syncNative(r);
    else syncWeb(r);
  } catch {
    /* scheduling must never crash the app */
  }
}

export async function sendTestNotification(sound: ReminderSound): Promise<boolean> {
  const msg = REMINDER_MESSAGES[0];
  try {
    if (isNative()) {
      await ensureChannels();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== "granted") return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_ID,
            ...msg,
            channelId: CHANNELS[sound].id,
            smallIcon: SMALL_ICON,
            autoCancel: true,
            schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          },
        ],
      });
      return true;
    }
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
    await webShow(msg.title, msg.body, "test");
    return true;
  } catch {
    return false;
  }
}
