import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, Download, FlaskConical, Plus, Search, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadFile, errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import LabSteps from '../../components/labs/LabSteps.jsx';
import { labCode, rxCode, relativeDay, todayStr } from '../../utils/format.js';

const copy = {
  PATIENT: { title: 'Lab tests', subtitle: 'Your bookings and reports', empty: 'Book a test, or your doctor can order one with your prescription.', rx: '/patient/prescriptions' },
  DOCTOR: { title: 'Lab tests', subtitle: 'Tests you ordered for your patients', empty: 'Order a test from any of your prescriptions.', rx: '/doctor/prescriptions' },
  ADMIN: { title: 'Lab tests', subtitle: 'Collect samples and upload reports', empty: 'No lab bookings yet.', rx: '/admin/prescriptions' },
};

const tabs = [
  ['', 'All'],
  ['BOOKED', 'Booked'],
  ['SAMPLE_COLLECTED', 'Sample collected'],
  ['REPORT_READY', 'Report ready'],
  ['CANCELLED', 'Cancelled'],
];

const MAX_REPORT_MB = 5;

export default function LabBookings() {
  const { user } = useAuth();
  const c = copy[user.role];
  const isAdmin = user.role === 'ADMIN';
  const [params] = useSearchParams();
  const booked = Number(params.get('booked')) || null;

  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  useEffect(() => setPage(1), [q, status]);

  const { data, loading, error, reload } = useApi('/lab-bookings', { page, limit: 10, ...(status && { status }), ...(q && { q }) });

  const run = async (b, action, request, message) => {
    setBusy(`${b.id}-${action}`);
    try {
      await request();
      toast.success(message);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const download = async (b) => {
    setBusy(`${b.id}-download`);
    try {
      await downloadFile(`/lab-bookings/${b.id}/report`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const cancel = (b) => {
    if (!window.confirm(`Cancel ${b.test.name} on ${relativeDay(b.bookingDate)}?`)) return;
    run(b, 'cancel', () => api.patch(`/lab-bookings/${b.id}/cancel`), `${labCode(b.id)} cancelled`);
  };

  // one hidden file input serves every row; remember which booking it's for
  const fileInput = useRef(null);
  const uploadFor = useRef(null);
  const chooseReport = (b) => {
    uploadFor.current = b;
    fileInput.current.value = '';
    fileInput.current.click();
  };
  const onFile = (e) => {
    const file = e.target.files[0];
    const b = uploadFor.current;
    if (!file || !b) return;
    if (file.type !== 'application/pdf') return toast.error('The report has to be a PDF file');
    if (file.size > MAX_REPORT_MB * 1024 * 1024) return toast.error(`The report must be under ${MAX_REPORT_MB} MB`);
    run(b, 'upload', () => api.put(`/lab-bookings/${b.id}/report`, file, { headers: { 'Content-Type': 'application/pdf' } }), `Report uploaded for ${b.patient.name}`);
  };

  return (
    <div>
      <PageHeader
        title={c.title}
        subtitle={c.subtitle}
        actions={user.role === 'PATIENT' && <ButtonLink to="/patient/lab-tests/book"><Plus className="h-4 w-4" /> Book a test</ButtonLink>}
      />

      {booked && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> Booked {labCode(booked)}. Show this number at the lab counter.
        </p>
      )}

      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setStatus(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${status === key ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500 hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {user.role !== 'PATIENT' && (
        <div className="relative mb-4 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by patient or test"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>
      )}

      <Card>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState title={status || q ? 'Nothing here' : 'No lab tests yet'} message={status || q ? undefined : c.empty} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.items.map((b) => (
                <li key={b.id} className={`flex flex-wrap items-center gap-x-6 gap-y-2 py-3 first:pt-0 ${b.id === booked ? '-mx-2 rounded-lg bg-brand-50 px-2' : ''}`}>
                  <div className="flex min-w-56 flex-1 items-start gap-3">
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <FlaskConical className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">{b.test.name}</p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{labCode(b.id)}</span> · {relativeDay(b.bookingDate)}
                        {user.role !== 'PATIENT' && <> · {b.patient.name}</>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {b.orderedBy ? (
                          <>
                            Ordered by {b.orderedBy.name}
                            {b.prescriptionId && <> with <Link to={`${c.rx}/${b.prescriptionId}`} className="text-brand-600 hover:underline">{rxCode(b.prescriptionId)}</Link></>}
                          </>
                        ) : (
                          'Booked by the patient'
                        )}
                      </p>
                    </div>
                  </div>

                  {b.status === 'CANCELLED' ? <StatusBadge status={b.status} /> : <LabSteps status={b.status} />}

                  <div className="flex w-full justify-end gap-1 sm:w-auto">
                    {b.status === 'BOOKED' && (
                      <Button variant="subtleDanger" size="sm" loading={busy === `${b.id}-cancel`} onClick={() => cancel(b)}>
                        Cancel
                      </Button>
                    )}
                    {isAdmin && b.status === 'BOOKED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={b.bookingDate > todayStr()}
                        title={b.bookingDate > todayStr() ? 'Booked for a later day' : undefined}
                        loading={busy === `${b.id}-collect`}
                        onClick={() => run(b, 'collect', () => api.patch(`/lab-bookings/${b.id}/collect`), `Sample collected from ${b.patient.name}`)}
                      >
                        Sample collected
                      </Button>
                    )}
                    {isAdmin && ['SAMPLE_COLLECTED', 'REPORT_READY'].includes(b.status) && (
                      <Button size="sm" variant={b.status === 'REPORT_READY' ? 'ghost' : 'primary'} loading={busy === `${b.id}-upload`} onClick={() => chooseReport(b)}>
                        <Upload className="h-4 w-4" /> {b.status === 'REPORT_READY' ? 'Replace' : 'Upload report'}
                      </Button>
                    )}
                    {b.status === 'REPORT_READY' && (
                      <Button size="sm" variant={isAdmin ? 'outline' : 'primary'} loading={busy === `${b.id}-download`} onClick={() => download(b)}>
                        <Download className="h-4 w-4" /> Report
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>

      {isAdmin && <input ref={fileInput} type="file" accept="application/pdf" className="hidden" onChange={onFile} aria-hidden="true" />}
    </div>
  );
}
