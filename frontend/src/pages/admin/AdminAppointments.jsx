import { useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadFile, errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { formatDate, formatTime, appointmentCode, todayStr } from '../../utils/format.js';

const statuses = ['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

export default function AdminAppointments() {
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  useEffect(() => setPage(1), [q]);

  const params = { page, limit: 15, ...(q && { q }), ...(status && { status }), ...(date && { date }) };
  const { data, loading, error, reload } = useApi('/appointments', params);

  const cancel = async (a) => {
    if (!window.confirm(`Cancel ${appointmentCode(a.id)} for ${a.patient.name}?`)) return;
    try {
      await api.patch(`/appointments/${a.id}/cancel`);
      toast.success(`${appointmentCode(a.id)} cancelled`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  // exports what the filters currently show, every page of it
  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile('/appointments/export.csv', { ...(q && { q }), ...(status && { status }), ...(date && { date }) });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Appointments"
        subtitle="Every booking across the hospital"
        actions={<Button variant="outline" loading={exporting} onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</Button>}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, doctor, specialization or reason"
            className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
        >
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{s.replace('_', '-').toLowerCase()}</option>)}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); setPage(1); }}
          className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
        />
        {(q || status || date) && (
          <Button variant="ghost" size="sm" className="h-9" onClick={() => { setSearch(''); setStatus(''); setDate(''); }}>
            Clear
          </Button>
        )}
      </div>

      <Card>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState title="No appointments match" message="Try a different search or clear the filters." />
        ) : (
          <>
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-5 py-2 font-medium">ID</th>
                    <th className="px-5 py-2 font-medium">When</th>
                    <th className="px-5 py-2 font-medium">Patient</th>
                    <th className="px-5 py-2 font-medium">Doctor</th>
                    <th className="px-5 py-2 font-medium">Status</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {data.items.map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-3 text-slate-500">{appointmentCode(a.id)}</td>
                      <td className="px-5 py-3">{formatDate(a.date)}, {formatTime(a.time)}</td>
                      <td className="px-5 py-3 font-medium">{a.patient.name}</td>
                      <td className="px-5 py-3">{a.doctor.name}<span className="block text-xs text-slate-400">{a.doctor.specialization}</span></td>
                      <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                      <td className="px-5 py-3 text-right">
                        {a.status === 'CONFIRMED' && a.date >= todayStr() && (
                          <Button variant="subtleDanger" size="sm" onClick={() => cancel(a)}>Cancel</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
