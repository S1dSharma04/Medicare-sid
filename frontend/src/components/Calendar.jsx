import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { todayStr, addDays } from '../utils/format.js';

const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const pad = (n) => String(n).padStart(2, '0');

// workingDays: weekday numbers the doctor consults on (0 = Sunday)
export default function Calendar({ value, onChange, workingDays, maxDaysAhead = 60 }) {
  const today = todayStr();
  const lastDay = addDays(today, maxDaysAhead);
  const [month, setMonth] = useState(() => (value || today).slice(0, 7)); // 'YYYY-MM'

  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const leadingBlanks = (firstDow + 6) % 7; // grid starts on Monday

  const shiftMonth = (delta) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  };

  const cells = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${month}-${pad(day)}`;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const off = !workingDays.includes(dow);
    const disabled = date < today || date > lastDay || off;
    cells.push({ day, date, disabled, off });
  }

  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          disabled={month <= today.slice(0, 7)}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold">{title}</p>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          disabled={month >= lastDay.slice(0, 7)}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {weekdays.map((w) => (
          <div key={w} className="py-1 font-medium text-slate-400">{w}</div>
        ))}
        {cells.map((c, i) =>
          c === null ? (
            <div key={`blank-${i}`} />
          ) : (
            <button
              key={c.date}
              type="button"
              disabled={c.disabled}
              onClick={() => onChange(c.date)}
              title={c.off ? 'Doctor not available' : undefined}
              className={`mx-auto grid h-10 w-10 place-items-center rounded-full text-sm transition-colors ${
                c.date === value
                  ? 'bg-brand-600 font-semibold text-white'
                  : c.disabled
                    ? `cursor-not-allowed text-slate-300 ${c.off && c.date >= today ? 'line-through' : ''}`
                    : 'hover:bg-brand-50'
              } ${c.date === today && c.date !== value ? 'ring-1 ring-brand-500' : ''}`}
            >
              {c.day}
            </button>
          ),
        )}
      </div>
      <p className="mt-3 text-xs text-slate-400">Struck-through days are the doctor's weekly off.</p>
    </div>
  );
}
