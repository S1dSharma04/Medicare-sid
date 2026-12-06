import { Link } from 'react-router';
import { CalendarPlus } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import StatTile from '../../components/dashboard/StatTile.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { relativeDay, formatDate, formatTime, longDate, istDate, rupees, rxCode, plural } from '../../utils/format.js';

const viewAll = (to) => <Link to={to} className="text-xs font-medium text-brand-700 hover:underline">View all</Link>;

function Overview({ data }) {
  const { stats, nextAppointments, recentPrescriptions, labTests } = data;
  const next = nextAppointments[0];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Upcoming appointments"
          value={stats.upcomingAppointments}
          hint={next ? `Next: ${relativeDay(next.date)}, ${formatTime(next.time)}` : 'Nothing booked'}
          to="/patient/appointments"
        />
        <StatTile label="Lab reports ready" value={stats.reportsReady} hint="Open to download" to="/patient/lab-tests" />
        <StatTile label="Pending orders" value={stats.pendingOrders} hint="Pay when you collect" to="/patient/orders" />
        <StatTile label="Medicines this month" value={rupees(stats.spendThisMonth)} hint={`${plural(stats.prescriptionsLast30Days, 'prescription')} in 30 days`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Next appointments" action={viewAll('/patient/appointments')} className="lg:col-span-2">
          {nextAppointments.length === 0 ? (
            <EmptyState
              title="No upcoming appointments"
              message="Find a doctor and pick a slot that suits you."
              action={<ButtonLink to="/patient/doctors" size="sm">Find a doctor</ButtonLink>}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {nextAppointments.map((a) => (
                <li key={a.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="w-24 shrink-0">
                    <p className="text-sm font-semibold">{relativeDay(a.date)}</p>
                    <p className="text-sm text-slate-500">{formatTime(a.time)}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium">
                      {a.doctor.name} <span className="font-normal text-slate-500">· {a.doctor.specialization}</span>
                    </p>
                    <p className="truncate text-sm text-slate-500">{a.reason}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Lab tests" action={viewAll('/patient/lab-tests')}>
          {labTests.length === 0 ? (
            <EmptyState title="No lab tests yet" action={<ButtonLink to="/patient/lab-tests/book" size="sm" variant="outline">Book a test</ButtonLink>} />
          ) : (
            <ul className="space-y-3">
              {labTests.map((t) => (
                <li key={t.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-slate-500">{formatDate(t.date)}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Recent prescriptions" action={viewAll('/patient/prescriptions')}>
        {recentPrescriptions.length === 0 ? (
          <EmptyState title="No prescriptions yet" message="They appear here after your doctor writes one." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentPrescriptions.map((rx) => (
              <li key={rx.id}>
                <Link to={`/patient/prescriptions/${rx.id}`} className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{rx.doctorName}</p>
                    <p className="text-xs text-slate-500">{rxCode(rx.id)} · {plural(rx.itemCount, 'medicine')}</p>
                  </div>
                  <span className="shrink-0 text-sm text-slate-500">{longDate(istDate(rx.createdAt))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function PatientDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/dashboard/patient');

  return (
    <div>
      <PageHeader
        title={`Namaste, ${user.name.split(' ')[0]}`}
        subtitle="Here's your health summary"
        actions={
          <ButtonLink to="/patient/doctors">
            <CalendarPlus className="h-4 w-4" /> Book appointment
          </ButtonLink>
        }
      />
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
