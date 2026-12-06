import { Link } from 'react-router';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import StatTile from '../../components/dashboard/StatTile.jsx';
import DayBars from '../../components/dashboard/DayBars.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { relativeDay, formatTime, longDate, istDate, rupees, appointmentCode, initials, plural } from '../../utils/format.js';

const viewAll = (to) => <Link to={to} className="text-xs font-medium text-brand-700 hover:underline">View all</Link>;

// one row per part: name and figure on top, a bar against the largest part (or the whole) under it
function ShareBars({ rows, max }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-slate-700">{r.label}</span>
            <span className="font-medium tabular-nums">{r.figure}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-brand-50">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${max ? (r.value / max) * 100 : 0}%` }} />
          </div>
          {r.note && <p className="mt-1 text-xs text-slate-500">{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function Overview({ data }) {
  const { kpis, revenueThisMonth: rev, appointmentsLast7Days, patientsByDepartment, latestAppointments, lowStock, recentRegistrations, labTestsByStatus } = data;

  const revenueRows = [
    { label: 'Consultations', value: rev.consultations, note: `${plural(rev.counts.visits, 'completed visit')}` },
    { label: 'Pharmacy', value: rev.pharmacy, note: `${plural(rev.counts.orders, 'delivered order')}` },
    { label: 'Lab tests', value: rev.lab, note: `${plural(rev.counts.labTests, 'report')} issued` },
  ].map((r) => ({ ...r, figure: rupees(r.value) }));

  const departments = patientsByDepartment.map((d) => ({ label: d.specialization, value: d.patients, figure: d.patients }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile label="Patients" value={kpis.patients} to="/admin/users" />
        <StatTile label="Active doctors" value={kpis.activeDoctors} to="/admin/users" />
        <StatTile label="Appointments today" value={kpis.appointmentsToday} to="/admin/appointments" />
        <StatTile label="Pending orders" value={kpis.pendingOrders} to="/admin/orders" />
        <StatTile label="Low stock" value={kpis.lowStock} hint="Under 10 units" to="/admin/medicines" attention={kpis.lowStock > 0} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Appointments, last 7 days" className="lg:col-span-2">
          <DayBars
            data={appointmentsLast7Days}
            dataKey="total"
            describe={(d) => [
              plural(d.total, 'appointment'),
              `${d.completed} completed, ${d.confirmed} confirmed`,
              `${d.cancelled} cancelled, ${d.noShow} no-show`,
            ]}
            emptyText="No appointments in the last 7 days"
          />
        </Card>

        <Card title="Revenue this month">
          <p className="text-3xl font-semibold text-ink">{rupees(rev.total)}</p>
          <p className="mb-5 mt-1 text-xs text-slate-500">Since {longDate(rev.from)}</p>
          <ShareBars rows={revenueRows} max={rev.total} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Latest bookings" action={viewAll('/admin/appointments')} className="min-w-0 lg:col-span-2">
          {latestAppointments.length === 0 ? (
            <EmptyState title="No bookings yet" />
          ) : (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-5 py-2 font-medium">ID</th>
                    <th className="px-5 py-2 font-medium">Patient</th>
                    <th className="px-5 py-2 font-medium">Doctor</th>
                    <th className="px-5 py-2 font-medium">When</th>
                    <th className="px-5 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {latestAppointments.map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-2.5 text-slate-500">{appointmentCode(a.id)}</td>
                      <td className="px-5 py-2.5 font-medium">{a.patientName}</td>
                      <td className="px-5 py-2.5">
                        {a.doctorName}
                        <span className="block text-xs text-slate-400">{a.specialization}</span>
                      </td>
                      <td className="px-5 py-2.5">{relativeDay(a.date)}, {formatTime(a.time)}</td>
                      <td className="px-5 py-2.5"><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Patients by department">
          {departments.length === 0 ? (
            <EmptyState title="No visits yet" />
          ) : (
            <>
              <ShareBars rows={departments} max={Math.max(...departments.map((d) => d.value))} />
              <p className="mt-4 text-xs text-slate-500">Unique patients per department, cancelled bookings left out</p>
            </>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card title="Low stock" action={viewAll('/admin/medicines')}>
          {lowStock.length === 0 ? (
            <EmptyState title="Stock levels look fine" />
          ) : (
            <ul className="space-y-2.5">
              {lowStock.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm">{m.name}</span>
                  {m.stock === 0 ? <Badge tone="red">Out of stock</Badge> : <Badge tone="amber">{m.stock} left</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="New patients" action={viewAll('/admin/users')}>
          {recentRegistrations.length === 0 ? (
            <EmptyState title="No sign-ups yet" />
          ) : (
            <ul className="space-y-3">
              {recentRegistrations.map((u) => (
                <li key={u.id} className="flex items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                    {initials(u.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    <p className="truncate text-xs text-slate-500">{u.email}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">{longDate(istDate(u.createdAt))}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Lab tests" action={viewAll('/admin/lab-tests')}>
          <ul className="space-y-2.5">
            {['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY', 'CANCELLED'].map((s) => (
              <li key={s} className="flex items-center justify-between">
                <StatusBadge status={s} />
                <span className="text-sm font-medium tabular-nums">{labTestsByStatus[s]}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { data, loading, error, reload } = useApi('/dashboard/admin');

  return (
    <div>
      <PageHeader title="Admin overview" subtitle="Hospital performance at a glance" />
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
