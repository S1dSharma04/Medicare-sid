import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { relativeDay, formatTime, appointmentCode, todayStr } from '../../utils/format.js';

const tabs = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
];

export default function MyAppointments() {
  const [when, setWhen] = useState('upcoming');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const { data, loading, error, reload } = useApi('/appointments', { when, page, limit: 10 });

  const switchTab = (key) => {
    setWhen(key);
    setPage(1);
  };

  const cancel = async (appt) => {
    if (!window.confirm(`Cancel your appointment with ${appt.doctor.name} on ${relativeDay(appt.date)}?`)) return;
    setBusyId(appt.id);
    try {
      await api.patch(`/appointments/${appt.id}/cancel`);
      toast.success('Appointment cancelled, the slot is free for others now');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const canChange = (a) => a.status === 'CONFIRMED' && a.date >= todayStr();

  return (
    <div>
      <PageHeader
        title="My appointments"
        actions={
          <ButtonLink to="/patient/doctors">
            <CalendarPlus className="h-4 w-4" /> Book appointment
          </ButtonLink>
        }
      />

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => switchTab(t.key)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium ${when === t.key ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState
            title={when === 'upcoming' ? 'No upcoming appointments' : 'No past visits yet'}
            message={when === 'upcoming' ? 'Find a doctor and book a slot that suits you.' : undefined}
            action={when === 'upcoming' && <ButtonLink to="/patient/doctors" size="sm">Find a doctor</ButtonLink>}
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.items.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <div className="w-24 shrink-0">
                    <p className="text-sm font-semibold">{relativeDay(a.date)}</p>
                    <p className="text-sm text-slate-500">{formatTime(a.time)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {a.doctor.name} <span className="font-normal text-slate-500">· {a.doctor.specialization}</span>
                    </p>
                    <p className="truncate text-sm text-slate-500">
                      {appointmentCode(a.id)} · {a.reason}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                  {a.prescriptionId && (
                    <ButtonLink to={`/patient/prescriptions/${a.prescriptionId}`} variant="outline" size="sm">
                      View prescription
                    </ButtonLink>
                  )}
                  {canChange(a) && (
                    <div className="flex gap-2">
                      <ButtonLink to={`/patient/appointments/${a.id}/reschedule`} variant="outline" size="sm">
                        Reschedule
                      </ButtonLink>
                      <Button variant="subtleDanger" size="sm" loading={busyId === a.id} onClick={() => cancel(a)}>
                        Cancel
                      </Button>
                    </div>
                  )}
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
