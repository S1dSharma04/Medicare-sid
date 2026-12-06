import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Search, SlidersHorizontal } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import Pagination from '../../components/Pagination.jsx';
import { ErrorState, EmptyState } from '../../components/States.jsx';
import DoctorCard from '../../components/doctors/DoctorCard.jsx';

const FILTER_KEYS = ['minFee', 'maxFee', 'minRating', 'minExp', 'available'];

function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex gap-4">
        <div className="h-12 w-12 rounded-full bg-slate-100" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded bg-slate-100" />
          <div className="h-3 w-1/3 rounded bg-slate-100" />
          <div className="h-3 w-1/2 rounded bg-slate-100" />
        </div>
      </div>
      <div className="mt-6 h-3 w-1/2 rounded bg-slate-100" />
      <div className="mt-2 h-3 w-2/3 rounded bg-slate-100" />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <div className="h-10 rounded-lg bg-slate-100" />
        <div className="h-10 rounded-lg bg-slate-100" />
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
        active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-500'
      }`}
    >
      {children}
    </button>
  );
}

export default function FindDoctors() {
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) ?? '';

  const [text, setText] = useState(get('q'));
  const [fee, setFee] = useState({ min: get('minFee'), max: get('maxFee') });
  const [feeError, setFeeError] = useState('');
  const [showFilters, setShowFilters] = useState(() => FILTER_KEYS.some((k) => params.has(k)));

  // any change other than paging goes back to page 1
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === '' || v === undefined || v === null) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const query = Object.fromEntries([...params.entries()].filter(([, v]) => v !== ''));
  const doctors = useApi('/doctors', { limit: 10, sort: 'rating', ...query });
  const specs = useApi('/doctors/specializations');

  const activeFilters = FILTER_KEYS.filter((k) => params.has(k)).length;

  const applyFees = () => {
    const min = fee.min === '' ? '' : Number(fee.min);
    const max = fee.max === '' ? '' : Number(fee.max);
    if ((min !== '' && min < 0) || (max !== '' && max < 0)) return setFeeError('Fees cannot be negative');
    if (min !== '' && max !== '' && min > max) return setFeeError('Minimum fee is higher than maximum');
    setFeeError('');
    update({ minFee: min, maxFee: max });
  };

  const resetFilters = () => {
    setFee({ min: '', max: '' });
    setFeeError('');
    update(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])));
  };

  const clearAll = () => {
    setText('');
    setFee({ min: '', max: '' });
    setParams(new URLSearchParams());
  };

  const data = doctors.data;

  return (
    <div>
      <PageHeader title="Find a doctor" subtitle="Search by name, speciality or what you're feeling" />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: text.trim() });
        }}
        className="flex flex-wrap gap-2"
      >
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Dr. Rao, cardiologist, fever, knee pain"
            maxLength={100}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <Button type="submit">Search</Button>
        <Button type="button" variant="outline" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
          <SlidersHorizontal className="h-4 w-4" />
          Filters{activeFilters > 0 && ` (${activeFilters})`}
        </Button>
      </form>

      {showFilters && (
        <div className="mt-3 grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">Fee range (₹)</p>
            <div className="flex gap-2">
              <Input
                name="minFee" type="number" min="0" placeholder="Min" aria-label="Minimum fee"
                value={fee.min} onChange={(e) => setFee({ ...fee, min: e.target.value })} onBlur={applyFees}
                onKeyDown={(e) => e.key === 'Enter' && applyFees()}
              />
              <Input
                name="maxFee" type="number" min="0" placeholder="Max" aria-label="Maximum fee"
                value={fee.max} onChange={(e) => setFee({ ...fee, max: e.target.value })} onBlur={applyFees}
                onKeyDown={(e) => e.key === 'Enter' && applyFees()}
              />
            </div>
            {feeError && <p className="mt-1 text-xs text-red-600">{feeError}</p>}
          </div>
          <Select label="Rating" name="minRating" value={get('minRating')} onChange={(e) => update({ minRating: e.target.value })}>
            <option value="">Any rating</option>
            <option value="4.5">4.5 and above</option>
            <option value="4">4.0 and above</option>
            <option value="3">3.0 and above</option>
          </Select>
          <Select label="Experience" name="minExp" value={get('minExp')} onChange={(e) => update({ minExp: e.target.value })}>
            <option value="">Any experience</option>
            <option value="5">5+ years</option>
            <option value="10">10+ years</option>
            <option value="15">15+ years</option>
          </Select>
          <Select label="Availability" name="available" value={get('available')} onChange={(e) => update({ available: e.target.value })}>
            <option value="">Any day</option>
            <option value="today">Available today</option>
            <option value="tomorrow">Available tomorrow</option>
          </Select>
          {activeFilters > 0 && (
            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>Reset filters</Button>
            </div>
          )}
        </div>
      )}

      <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
        <Chip active={!params.get('specialization')} onClick={() => update({ specialization: '' })}>All</Chip>
        {specs.data?.map((s) => (
          <Chip key={s.name} active={params.get('specialization') === s.name} onClick={() => update({ specialization: s.name })}>
            {s.name}
          </Chip>
        ))}
      </div>

      <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {data ? `${data.total} doctor${data.total === 1 ? '' : 's'} found` : ' '}
          {get('q') && <> for “<span className="font-medium text-ink">{get('q')}</span>”</>}
        </p>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Sort by
          <select
            value={get('sort') || 'rating'}
            onChange={(e) => update({ sort: e.target.value === 'rating' ? '' : e.target.value })}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-sm"
          >
            <option value="rating">Rating</option>
            <option value="fee">Fee: low to high</option>
            <option value="fee_desc">Fee: high to low</option>
            <option value="experience">Experience</option>
          </select>
        </label>
      </div>

      {doctors.error ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <ErrorState message={doctors.error} onRetry={doctors.reload} />
        </div>
      ) : doctors.loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <CardSkeleton key={i} />)}
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState
            title="No doctors found"
            message="Try a different name or symptom, or remove some filters."
            action={<Button variant="outline" size="sm" onClick={clearAll}>Clear search</Button>}
          />
        </div>
      ) : (
        <>
          <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${doctors.loading ? 'opacity-60' : ''}`}>
            {data.items.map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            onChange={(p) => {
              update({ page: p });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}
