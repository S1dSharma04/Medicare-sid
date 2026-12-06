const tones = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  gray: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/20',
};

export default function Badge({ tone = 'gray', children }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}

const statusTone = {
  CONFIRMED: ['blue', 'Confirmed'],
  COMPLETED: ['green', 'Completed'],
  CANCELLED: ['gray', 'Cancelled'],
  NO_SHOW: ['red', 'No-show'],
  PENDING: ['amber', 'Pending'],
  DELIVERED: ['green', 'Delivered'],
  BOOKED: ['blue', 'Booked'],
  SAMPLE_COLLECTED: ['amber', 'Sample collected'],
  REPORT_READY: ['green', 'Report ready'],
};

export function StatusBadge({ status }) {
  const [tone, label] = statusTone[status] ?? ['gray', status];
  return <Badge tone={tone}>{label}</Badge>;
}
