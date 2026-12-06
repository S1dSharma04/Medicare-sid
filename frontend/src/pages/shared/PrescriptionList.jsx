import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Search } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { rxCode, istDate, longDate } from '../../utils/format.js';

const copy = {
  PATIENT: { base: '/patient/prescriptions', title: 'My prescriptions', subtitle: 'Prescriptions from your visits', empty: 'Prescriptions appear here after a doctor completes your visit.' },
  DOCTOR: { base: '/doctor/prescriptions', title: 'Prescriptions', subtitle: "Prescriptions you've written", empty: 'Complete a visit from your queue and write the first one.' },
  PHARMACIST: { base: '/pharmacy/prescriptions', title: 'Prescriptions', subtitle: 'Look up a prescription to dispense against', empty: 'No prescriptions yet.' },
  ADMIN: { base: '/admin/prescriptions', title: 'Prescriptions', subtitle: 'All prescriptions across the hospital', empty: 'No prescriptions yet.' },
};

export default function PrescriptionList() {
  const { user } = useAuth();
  const c = copy[user.role];
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [q]);

  const { data, loading, error, reload } = useApi('/prescriptions', { page, limit: 10, ...(q && { q }) });

  const counterpart = (rx) => (user.role === 'PATIENT' ? rx.doctor.name : rx.patient.name);
  const counterpartSub = (rx) => (user.role === 'PATIENT' ? rx.doctor.specialization : ['ADMIN', 'PHARMACIST'].includes(user.role) ? `by ${rx.doctor.name}` : rx.appointment.reason);

  return (
    <div>
      <PageHeader title={c.title} subtitle={c.subtitle} />

      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={user.role === 'PATIENT' ? 'Search by doctor or medicine' : 'Search by patient, medicine or advice'}
          className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500"
        />
      </div>

      <Card>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState title={q ? 'Nothing matches your search' : 'No prescriptions yet'} message={q ? undefined : c.empty} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.items.map((rx) => (
                <li key={rx.id}>
                  <Link to={`${c.base}/${rx.id}`} className="-mx-2 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg px-2 py-3 hover:bg-slate-50">
                    <div className="w-28 shrink-0">
                      <p className="font-mono text-sm font-semibold">{rxCode(rx.id)}</p>
                      <p className="text-xs text-slate-500">{longDate(istDate(rx.createdAt))}</p>
                    </div>
                    <div className="w-48 min-w-0">
                      <p className="truncate font-medium">{counterpart(rx)}</p>
                      <p className="truncate text-xs text-slate-500">{counterpartSub(rx)}</p>
                    </div>
                    <p className="min-w-0 flex-1 truncate text-sm text-slate-600">
                      {rx.items.map((i) => i.medicine.name).join(', ')}
                    </p>
                    <span className="text-xs text-slate-400">{rx.items.length} item{rx.items.length === 1 ? '' : 's'}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
