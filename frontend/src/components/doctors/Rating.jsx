import { Star } from 'lucide-react';

export default function Rating({ value, count, size = 'sm' }) {
  const icon = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return (
    <span className="inline-flex items-center gap-1 text-sm text-slate-600">
      <Star className={`${icon} fill-amber-400 text-amber-400`} />
      <span className="font-medium text-ink">{Number(value).toFixed(1)}</span>
      {count !== undefined && <span className="text-slate-400">({count})</span>}
    </span>
  );
}
