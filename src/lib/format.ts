import { brand } from "@/config/brand";

const tz = brand.timezone;
const locale = brand.locale;

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: tz, ...opts });

const dayLong = fmt({ weekday: "long", day: "numeric", month: "long" });
const dayShort = fmt({ weekday: "short", day: "numeric", month: "short" });
const dateOnly = fmt({ day: "numeric", month: "long", year: "numeric" });
const dateShortNoDay = fmt({ day: "numeric", month: "short" });
const time = fmt({ hour: "2-digit", minute: "2-digit" });
const weekdayLong = fmt({ weekday: "long" });
const weekdayShort = fmt({ weekday: "short" });
const ymd = fmt({ year: "numeric", month: "2-digit", day: "2-digit" });

type D = string | Date;
const d = (v: D) => (typeof v === "string" ? new Date(v) : v);

/** « jeudi 14 janvier » */
export const formatDayLong = (v: D) => dayLong.format(d(v));
/** « jeu. 14 janv. » */
export const formatDayShort = (v: D) => dayShort.format(d(v)).replace(/\s+/g, " ");
/** « 14 janvier 2027 » */
export const formatDate = (v: D) => dateOnly.format(d(v));
export const formatDateShort = (v: D) => dateShortNoDay.format(d(v));
/** « 18:00 » */
export const formatTime = (v: D) => time.format(d(v)).replace(" h ", ":").replace("h", ":");
export const formatWeekday = (v: D) => weekdayLong.format(d(v));
export const formatWeekdayShort = (v: D) => weekdayShort.format(d(v));
export const formatDateTime = (v: D) => `${formatDayLong(v)} à ${formatTime(v)}`;

/** Date locale Bruxelles au format AAAA-MM-JJ. */
export function localYmd(v: D): string {
  const parts = ymd.formatToParts(d(v));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** 10800 → « 108 € », 3550 → « 35,50 € » */
export function formatPrice(cents: number, opts: { forceDecimals?: boolean } = {}): string {
  const euros = cents / 100;
  const whole = Number.isInteger(euros) && !opts.forceDecimals;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(euros);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** Heure locale « HH:MM » depuis un champ time Postgres « 18:00:00 ». */
export const formatLocalTime = (t: string) => t.slice(0, 5);

export const isoWeekdayNames = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"] as const;

export function initials(name: string): string {
  return name
    .split(/[\s.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/** Majuscule initiale uniquement : « sam. 12 déc. » → « Sam. 12 déc. » */
export const capFirst = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** « A », « A et B », « A, B et C ». */
export function frList(items: string[]): string {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}
