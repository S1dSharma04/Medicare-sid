import { Check } from 'lucide-react';

const steps = [
  ['BOOKED', 'Booked'],
  ['SAMPLE_COLLECTED', 'Sample collected'],
  ['REPORT_READY', 'Report ready'],
];

// Booked -> Sample collected -> Report ready, with the current step highlighted
export default function LabSteps({ status }) {
  const current = steps.findIndex(([key]) => key === status);
  return (
    <ol className="flex items-center gap-1 text-xs" aria-label="Progress">
      {steps.map(([key, label], i) => {
        const done = i <= current;
        return (
          <li key={key} className="flex items-center gap-1" aria-current={i === current ? 'step' : undefined}>
            {i > 0 && <span className={`h-px w-4 sm:w-6 ${done ? 'bg-brand-500' : 'bg-slate-200'}`} />}
            <span className={`grid h-4 w-4 place-items-center rounded-full ${done ? 'bg-brand-600 text-white' : 'border border-slate-300'}`}>
              {done && <Check className="h-3 w-3" />}
            </span>
            <span className={`whitespace-nowrap ${i === current ? 'font-medium text-ink' : 'hidden text-slate-400 sm:inline'}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
