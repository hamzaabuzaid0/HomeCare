// The shop works on Cairo time, but the database stores moments in UTC.
// "Ramadan code ends on 30 March" must mean the end of 30 March IN CAIRO, and "today's sales"
// must start at midnight Cairo time, not midnight in London where the server's clock might be.
// Egypt uses daylight saving time in summer (UTC+3, otherwise UTC+2), so we ask the
// built-in time-zone database instead of hard-coding "+2".

export const SHOP_TIME_ZONE = "Africa/Cairo";

function offsetMinutes(at: Date) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value ?? "GMT+02:00";
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** A Cairo wall-clock time → the real moment (Date). */
export function cairoTime(year: number, month: number, day: number, h = 0, min = 0, s = 0, ms = 0) {
  const guess = Date.UTC(year, month - 1, day, h, min, s, ms);
  return new Date(guess - offsetMinutes(new Date(guess)) * 60_000);
}

/** "2026-12-31" (from a date input) → start or end of that day in Cairo. */
export function cairoDayStart(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return cairoTime(y, m, d);
}
export function cairoDayEnd(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return cairoTime(y, m, d, 23, 59, 59, 999);
}

/** The Cairo calendar date of a moment, as "YYYY-MM-DD". */
export function cairoYmd(at: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TIME_ZONE }).format(at);
}

/** Midnight (Cairo) at the start of today, or N days before today. */
export function cairoStartOfDay(daysAgo = 0, now = new Date()) {
  const [y, m, d] = cairoYmd(now).split("-").map(Number);
  return cairoTime(y, m, d - daysAgo);
}
