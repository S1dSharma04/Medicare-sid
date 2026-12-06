import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import Badge from '../ui/Badge.jsx';
import Spinner from '../ui/Spinner.jsx';
import { rupees } from '../../utils/format.js';

export function StockBadge({ medicine }) {
  if (medicine.expired) return <Badge tone="red">Expired</Badge>;
  if (medicine.outOfStock) return <Badge tone="red">Out of stock</Badge>;
  if (medicine.lowStock) return <Badge tone="amber">Low stock · {medicine.stock}</Badge>;
  return <Badge tone="green">In stock · {medicine.stock}</Badge>;
}

// search box over the medicine master; `exclude` hides medicines already on the Rx
export default function MedicinePicker({ onPick, exclude = [] }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const q = useDebounced(text.trim(), 250);
  const { data, loading } = useApi(open ? '/medicines' : null, { limit: 8, ...(q && { q }) });

  const options = data?.items.filter((m) => !exclude.includes(m.id)) ?? [];

  const pick = (m) => {
    onPick(m);
    setText('');
    setOpen(false);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
      <input
        value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (options[0]) pick(options[0]);
          }
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder="Search medicine to add, e.g. paracetamol"
        className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        aria-label="Search medicines"
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {loading && !data ? (
            <li className="flex items-center gap-2 px-3 py-2 text-sm text-slate-500"><Spinner size="sm" /> Searching…</li>
          ) : options.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">No matching medicines</li>
          ) : (
            options.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  // keep focus in the input so onBlur doesn't close the list before the click lands
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(m)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-brand-50"
                >
                  <Plus className="h-4 w-4 text-brand-600" />
                  <span className="flex-1">
                    <span className="font-medium">{m.name}</span>
                    <span className="ml-2 text-xs text-slate-400">{m.category} · {rupees(m.price)}</span>
                  </span>
                  <StockBadge medicine={m} />
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
