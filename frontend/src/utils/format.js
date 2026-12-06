// Dates come from the API as 'YYYY-MM-DD' and times as 'HH:MM' (hospital time, IST).
const TZ = 'Asia/Kolkata';

export const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });

// timestamps (createdAt etc.) are UTC; just after midnight IST they are still "yesterday" in UTC
export const istDate = (timestamp) => new Date(timestamp).toLocaleDateString('en-CA', { timeZone: TZ });

export const longDate = (dateStr) => formatDate(dateStr, { day: 'numeric', month: 'short', year: 'numeric' });

export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function formatDate(dateStr, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
}

export function relativeDay(dateStr) {
  const today = todayStr();
  if (dateStr === today) return 'Today';
  if (dateStr === addDays(today, 1)) return 'Tomorrow';
  if (dateStr === addDays(today, -1)) return 'Yesterday';
  return formatDate(dateStr);
}

export function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const appointmentCode = (id) => `APT-${String(id).padStart(5, '0')}`;

export const initials = (name) =>
  name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

export const rxCode = (id) => `RX-${String(id).padStart(5, '0')}`;

export const orderCode = (id) => `ORD-${String(id).padStart(5, '0')}`;

export const labCode = (id) => `LAB-${String(id).padStart(5, '0')}`;

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
