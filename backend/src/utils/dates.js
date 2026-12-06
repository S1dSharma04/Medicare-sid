// The hospital runs on IST. Dates travel as 'YYYY-MM-DD' strings and times as 'HH:MM';
// Prisma hands DATE/TIME columns back as JS Dates pinned to UTC, so convert at the edges.
const TZ = 'Asia/Kolkata';

export function todayStr() {
  return new Date().toLocaleDateString('en-CA', { timeZone: TZ });
}

export function nowTimeStr() {
  return new Date().toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
}

export const toDbDate = (dateStr) => new Date(`${dateStr}T00:00:00.000Z`);
export const fromDbDate = (date) => date.toISOString().slice(0, 10);

export const toDbTime = (hhmm) => new Date(`1970-01-01T${hhmm}:00.000Z`);
export const fromDbTime = (date) => date.toISOString().slice(11, 16);

export function addDays(dateStr, days) {
  const d = toDbDate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDbDate(d);
}

// 0 = Sunday ... 6 = Saturday
export const weekday = (dateStr) => toDbDate(dateStr).getUTCDay();

export const isValidDateStr = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDbDate(s).getTime()) && fromDbDate(toDbDate(s)) === s;

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

// timestamps (created_at etc.) are instants; these line them up with IST calendar days
export const istStart = (dateStr) => new Date(`${dateStr}T00:00:00+05:30`);
export const istDateOf = (instant) => instant.toLocaleDateString('en-CA', { timeZone: TZ });

export const lastDays = (n, end = todayStr()) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
