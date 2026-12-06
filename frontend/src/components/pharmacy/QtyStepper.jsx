import { Minus, Plus } from 'lucide-react';

export default function QtyStepper({ value, max, onChange, label = 'Quantity' }) {
  const set = (v) => onChange(Math.max(1, Math.min(max, v)));
  return (
    <div className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= 1} className="grid h-full w-8 place-items-center text-slate-500 disabled:opacity-30" aria-label="Decrease">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="number"
        min="1"
        max={max}
        value={value}
        onChange={(e) => e.target.value !== '' && set(Number.parseInt(e.target.value, 10) || 1)}
        className="h-full w-10 border-x border-slate-200 text-center text-sm outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        aria-label={label}
      />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} className="grid h-full w-8 place-items-center text-slate-500 disabled:opacity-30" aria-label="Increase">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
