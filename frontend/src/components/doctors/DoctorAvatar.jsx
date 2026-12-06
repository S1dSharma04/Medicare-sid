import { initials } from '../../utils/format.js';

// colour picked from the id so a doctor keeps the same avatar everywhere
const palette = ['bg-brand-100 text-brand-700', 'bg-sky-100 text-sky-700', 'bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-700', 'bg-violet-100 text-violet-700', 'bg-emerald-100 text-emerald-700'];

export default function DoctorAvatar({ id, name, size = 'md' }) {
  const dims = size === 'lg' ? 'h-16 w-16 text-xl' : 'h-12 w-12 text-base';
  return (
    <div className={`grid shrink-0 place-items-center rounded-full font-semibold ${dims} ${palette[id % palette.length]}`}>
      {initials(name)}
    </div>
  );
}
