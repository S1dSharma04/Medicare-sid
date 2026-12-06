import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { formatDate, formatTime, todayStr, addDays, initials } from '../../utils/format.js';

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

export default function DoctorQueue() {
  const [date, setDate] = useState(todayStr());
  const [busy, setBusy] = useState(null);
  const { data, loading, error, reload } = useApi('/appointments/queue', { date });

  const isFuture = date > todayStr();

  const mark = async (appt, status) => {
    setBusy(`${appt.id}-${status}`);
    try {
      await api.patch(`/appointments/${appt.id}/status`, { status });
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={date === todayStr() ? "Today's queue" : `Queue for ${formatDate(date)}`}
        subtitle="Patients in slot order"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, -1))}>Previous</Button>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 px-2 text-sm"
            />
            <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, 1))}>Next</Button>
          </div>
        }
      />

      {data && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Appointments" value={data.summary.total} />
          <Stat label="Waiting" value={data.summary.waiting} />
          <Stat label="Completed" value={data.summary.completed} />
          <Stat label="No-show" value={data.summary.noShow} />
        </div>
      )}

      <Card>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState title="No patients booked" message="Nothing scheduled for this day." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                <span className="w-20 shrink-0 text-sm font-semibold text-brand-700">{formatTime(a.time)}</span>
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  {initials(a.patient.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.patient.name}</p>
                  <p className="truncate text-sm text-slate-500">
                    {[a.patient.age && `${a.patient.age} yrs`, a.patient.gender, a.reason].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <StatusBadge status={a.status} />
                {a.status === 'CONFIRMED' && !isFuture && (
                  <div className="flex gap-2">
                    <Button size="sm" loading={busy === `${a.id}-COMPLETED`} onClick={() => mark(a, 'COMPLETED')}>
                      Complete
                    </Button>
                    <Button size="sm" variant="outline" loading={busy === `${a.id}-NO_SHOW`} onClick={() => mark(a, 'NO_SHOW')}>
                      No-show
                    </Button>
                  </div>
                )}
                {a.status === 'COMPLETED' &&
                  (a.prescriptionId ? (
                    <ButtonLink to={`/doctor/prescriptions/${a.prescriptionId}`} size="sm" variant="outline">View Rx</ButtonLink>
                  ) : (
                    <ButtonLink to={`/doctor/appointments/${a.id}/prescription`} size="sm">Write Rx</ButtonLink>
                  ))}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
