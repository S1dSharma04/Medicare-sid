import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, todayStr } from '../../utils/format.js';

const tick = { fontSize: 12, fill: '#64748b' };

const dayLabel = (date) => (date === todayStr() ? 'Today' : formatDate(date, { weekday: 'short' }));

// One column per day, all in the brand colour. describe(row) gives the tooltip lines for a day.
export default function DayBars({ data, dataKey, describe, emptyText }) {
  if (data.every((d) => d[dataKey] === 0)) {
    return <p className="grid h-60 place-items-center text-sm text-slate-500">{emptyText}</p>;
  }

  const summary = data.map((d) => `${formatDate(d.date)}: ${d[dataKey]}`).join(', ');

  return (
    <div className="h-60" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="date" tickFormatter={dayLabel} tick={tick} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={28} />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            isAnimationActive={false}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
                  <p className="font-medium text-ink">{formatDate(payload[0].payload.date)}</p>
                  {describe(payload[0].payload).map((line) => (
                    <p key={line} className="text-slate-600">{line}</p>
                  ))}
                </div>
              ) : null
            }
          />
          <Bar dataKey={dataKey} fill="#17736a" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
