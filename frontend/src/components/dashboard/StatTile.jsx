import { Link } from 'react-router';
import { AlertTriangle } from 'lucide-react';

const box = 'block rounded-xl border border-slate-200 bg-white px-4 py-3';

// attention adds a warning icon next to the label; the number itself stays in the normal text colour
export default function StatTile({ label, value, hint, to, attention = false }) {
  const body = (
    <>
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        {attention && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-label="Needs attention" />}
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-slate-500">{hint}</p>}
    </>
  );
  if (!to) return <div className={box}>{body}</div>;
  return (
    <Link to={to} className={`${box} transition-colors hover:border-brand-500`}>
      {body}
    </Link>
  );
}
