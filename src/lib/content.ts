import type { BackgroundId, DhikrId, ThemeId } from "./tasbeeh";

export interface DhikrInfo {
  id: DhikrId;
  /** short text for the tabs */
  tab: string;
  /** vocalised text for the header */
  title: string;
  /** authentic virtue shown under the dhikr */
  virtue: string;
}

export const DHIKRS: DhikrInfo[] = [
  {
    id: "subhan",
    tab: "سبحان الله",
    title: "سُبْحَانَ ٱللَّهِ",
    virtue: "كلمتان خفيفتان على اللسان، ثقيلتان في الميزان",
  },
  {
    id: "hamd",
    tab: "الحمد لله",
    title: "ٱلْحَمْدُ لِلَّهِ",
    virtue: "والحمد لله تملأ الميزان",
  },
  {
    id: "akbar",
    tab: "الله أكبر",
    title: "ٱللَّهُ أَكْبَرُ",
    virtue: "أحبّ الكلام إلى الله أربع، منها: الله أكبر",
  },
  {
    id: "tahlil",
    tab: "لا إله إلا الله",
    title: "لَا إِلَٰهَ إِلَّا ٱللَّهُ",
    virtue: "أفضل الذكر: لا إله إلا الله",
  },
  {
    id: "istighfar",
    tab: "أستغفر الله",
    title: "أَسْتَغْفِرُ ٱللَّهَ",
    virtue: "إني لأستغفر الله في اليوم أكثر من سبعين مرة",
  },
  {
    id: "salawat",
    tab: "الصلاة على النبي ﷺ",
    title: "ٱللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ ﷺ",
    virtue: "من صلّى عليّ صلاةً صلّى الله عليه بها عشرًا",
  },
];

export const dhikrById = (id: DhikrId): DhikrInfo => DHIKRS.find((d) => d.id === id) ?? DHIKRS[0];

export const THEMES: {
  id: ThemeId;
  name: string;
  sky: [string, string];
  mosque: string;
  accent: string;
}[] = [
  { id: "classic", name: "كلاسيكي فاتح", sky: ["#fff6dc", "#bfe0f5"], mosque: "#ffffff", accent: "#c9992b" },
  { id: "green", name: "أخضر إسلامي", sky: ["#0c5a2c", "#1f9d4b"], mosque: "#e9ffe9", accent: "#7dffa8" },
  { id: "purple", name: "بنفسجي هادئ", sky: ["#3a0d63", "#a64bd6"], mosque: "#f0dcff", accent: "#ffd1f3" },
  { id: "blue", name: "أزرق ليلي", sky: ["#050f4a", "#2a5bff"], mosque: "#dfe9ff", accent: "#ffe9a0" },
  { id: "dark", name: "داكن", sky: ["#050403", "#3b2a10"], mosque: "#d8b25a", accent: "#f1c04a" },
  { id: "rose", name: "وردي", sky: ["#8e0f52", "#ff7ab8"], mosque: "#fff0f7", accent: "#fff" },
];

export const BACKGROUNDS: { id: BackgroundId; name: string }[] = [
  { id: "scene", name: "مشهد الثيم" },
  { id: "haram", name: "المسجد الحرام" },
  { id: "stars", name: "سماء الليل" },
  { id: "geometric", name: "زخارف" },
  { id: "clean", name: "سادة" },
  { id: "wood", name: "سبحة خشبية" },
];

/** Notification texts (authentic dhikr / salawat reminders). */
export const REMINDER_MESSAGES: { title: string; body: string }[] = [
  { title: "المسبحة الذكية", body: "صلِّ على محمد ﷺ" },
  { title: "المسبحة الذكية", body: "لا تنسَ ذكر الله." },
  { title: "المسبحة الذكية", body: "اجعل لسانك رطباً بذكر الله." },
  { title: "المسبحة الذكية", body: "دقيقة من الذكر تملأ قلبك طمأنينة." },
  { title: "المسبحة الذكية", body: "أكثر من الصلاة على النبي ﷺ." },
];

export const MORNING_MESSAGE = {
  title: "أذكار الصباح",
  body: "أصبحنا وأصبح الملك لله.. ابدأ يومك بذكر الله ﷺ",
};
export const EVENING_MESSAGE = {
  title: "أذكار المساء",
  body: "أمسينا وأمسى الملك لله.. اختم يومك بذكر الله ﷺ",
};

/** Fixed line shown in the tasbeeh interface. */
export const TAGLINE = "اذكر الله بحضور قلبك ولسانك";

/** Footer shown at the bottom of the app. */
export const FOOTER_LINE = "مسبحتي الذكية • رفيقك الدائم لذكر الله وطمأنينة القلب.";
export const FOOTER_CREDIT = "إعداد الأخ / يوسف ضبعان بمساعدة AI";

/** Encouraging lines — a different one is shown each time (app start, finished round, dhikr switch, tap). */
export const MOTIVATION: string[] = [
  "ما شاء الله تبارك الرحمن",
  "قم بدعوة صادقة صغيرة",
  "ألا بذكر الله تطمئن القلوب",
  "فاذكروني أذكركم",
  "صلِّ على النبي ﷺ",
  "كل ذكرة .. تقرّبك من الله",
  "خطوة صغيرة .. تصنع فرقًا كبيرًا",
  "اللهم أعنّا على ذكرك وشكرك وحسن عبادتك",
  "تقبّل الله منك",
  "جزاك الله خيرًا .. واصل ولا تتوقف",
];

export const INTERVAL_OPTIONS = [
  { value: 30, label: "كل 30 دقيقة" },
  { value: 60, label: "كل ساعة" },
  { value: 120, label: "كل ساعتين" },
  { value: 180, label: "كل 3 ساعات" },
  { value: 240, label: "كل 4 ساعات" },
  { value: 360, label: "كل 6 ساعات" },
];

export const SOUND_OPTIONS = [
  { value: "chime", label: "رنين الذكر" },
  { value: "bell", label: "جرس هادئ" },
  { value: "default", label: "صوت النظام" },
] as const;
