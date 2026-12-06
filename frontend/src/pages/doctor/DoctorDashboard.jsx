import { Link } from 'react-router';
import { ClipboardList, FlaskConical, Star } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import StatTile from '../../components/dashboard/StatTile.jsx';
import DayBars from '../../components/dashboard/DayBars.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { relativeDay, formatTime, longDate, istDate, initials, plural } from '../../utils/format.js';

function Stars({ value }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`h-4 w-4 ${i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
      ))}
    </span>
  );
}

function NextPatient({ patient, waiting }) {
  if (!patient) {
    return (
      <div className="flex h-full flex-col justify-center gap-1 rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-xs text-slate-500">Next patient</p>
        <p className="font-medium">No one waiting</p>
        <p className="text-sm text-slate-500">Today's remaining slots are free.</p>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col gap-4 rounded-xl border border-brand-100 bg-brand-50 p-5">
      <p className="text-xs font-medium text-brand-700">Next patient · {formatTime(patient.time)}</p>
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-sm font-semibold text-brand-700">
          {initials(patient.name)}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-ink">{patient.name}</p>
          <p className="truncate text-sm text-slate-600">{patient.reason}</p>
        </div>
      </div>
      <ButtonLink to="/doctor/queue" size="sm" className="self-start">
        <ClipboardList className="h-4 w-4" /> Open queue ({waiting} waiting)
      </ButtonLink>
    </div>
  );
}

function Overview({ data }) {
  const { today, nextPatient, upcomingWeek, rating, recentReviews, awaitingPrescription, labReportsReadyThisWeek } = data;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <StatTile label="Today's appointments" value={today.total} hint={today.cancelled ? `${today.cancelled} cancelled` : undefined} />
          <StatTile label="Waiting" value={today.waiting} to="/doctor/queue" />
          <StatTile label="Completed" value={today.completed} />
          <StatTile label="No-show" value={today.noShow} />
        </div>
        <NextPatient patient={nextPatient} waiting={today.waiting} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Bookings, next 7 days" className="lg:col-span-2">
          <DayBars
            data={upcomingWeek}
            dataKey="appointments"
            describe={(d) => [plural(d.appointments, 'appointment')]}
            emptyText="No bookings in the next 7 days"
          />
        </Card>

        <Card title="Awaiting prescription">
          {awaitingPrescription.length === 0 ? (
            <EmptyState title="All caught up" message="Every completed visit has a prescription." />
          ) : (
            <ul className="space-y-3">
              {awaitingPrescription.map((a) => (
                <li key={a.appointmentId} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.patientName}</p>
                    <p className="text-xs text-slate-500">{relativeDay(a.date)}, {formatTime(a.time)}</p>
                  </div>
                  <ButtonLink to={`/doctor/appointments/${a.appointmentId}/prescription`} size="sm" variant="outline">
                    Write Rx
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}
          <Link to="/doctor/lab-tests" className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600 hover:text-brand-700">
            <FlaskConical className="h-4 w-4 text-slate-400" />
            {plural(labReportsReadyThisWeek, 'lab report')} ready this week
          </Link>
        </Card>
      </div>

      <Card
        title="Patient reviews"
        action={
          rating.count > 0 && (
            <span className="flex items-center gap-2 text-sm">
              <Stars value={rating.average} />
              <span className="font-semibold">{rating.average.toFixed(1)}</span>
              <span className="text-slate-500">({plural(rating.count, 'review')})</span>
            </span>
          )
        }
      >
        {recentReviews.length === 0 ? (
          <EmptyState title="No reviews yet" />
        ) : (
          <ul className="grid gap-4 md:grid-cols-3">
            {recentReviews.map((r) => (
              <li key={r.id} className="rounded-lg bg-slate-50 p-4">
                <Stars value={r.rating} />
                <p className="mt-2 text-sm text-slate-700">{r.comment || 'No comment left.'}</p>
                <p className="mt-2 text-xs text-slate-500">{r.patientName} · {longDate(istDate(r.createdAt))}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function DoctorDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/dashboard/doctor');

  return (
    <div>
      <PageHeader title={user.name} subtitle="Your day at a glance" />
      {loading && !data ? (
        <Card><Loading /></Card>
      ) : error ? (
        <Card><ErrorState message={error} onRetry={reload} /></Card>
      ) : (
        <Overview data={data} />
      )}
    </div>
  );
}
