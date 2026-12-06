import { Link } from 'react-router';
import useApi from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import StatTile from '../../components/dashboard/StatTile.jsx';
import DayBars from '../../components/dashboard/DayBars.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { longDate, rupees, orderCode, todayStr, plural } from '../../utils/format.js';

const viewAll = (to) => <Link to={to} className="text-xs font-medium text-brand-700 hover:underline">View all</Link>;

function waitingFor(createdAt) {
  const hours = Math.floor((Date.now() - new Date(createdAt)) / 3_600_000);
  if (hours < 1) return 'just now';
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function StockTable({ items, render, empty }) {
  if (items.length === 0) return <EmptyState title={empty} />;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{m.name}</p>
            <p className="text-xs text-slate-500">{m.category}</p>
          </div>
          {render(m)}
        </li>
      ))}
    </ul>
  );
}

function Overview({ data }) {
  const { stats, oldestPending, lowStock, expiring, ordersLast7Days } = data;
  const today = todayStr();

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Orders to fulfil" value={stats.pendingOrders} hint="Waiting for pickup" to="/pharmacy/orders" />
        <StatTile label="Delivered today" value={stats.deliveredToday} hint={`${rupees(stats.salesToday)} in sales`} />
        <StatTile
          label="Low stock"
          value={stats.lowStock + stats.outOfStock}
          hint={`${stats.outOfStock} out of stock`}
          to="/pharmacy/medicines"
          attention={stats.outOfStock > 0}
        />
        <StatTile
          label="Expired or expiring"
          value={stats.expired + stats.expiringSoon}
          hint={`${stats.expired} expired, ${stats.expiringSoon} within 30 days`}
          to="/pharmacy/medicines"
          attention={stats.expired > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Orders placed, last 7 days" className="lg:col-span-2">
          <DayBars
            data={ordersLast7Days}
            dataKey="orders"
            describe={(d) => [plural(d.orders, 'order')]}
            emptyText="No orders in the last 7 days"
          />
        </Card>

        <Card title="Oldest pending" action={viewAll('/pharmacy/orders')}>
          {oldestPending.length === 0 ? (
            <EmptyState title="Nothing to fulfil" message="New orders show up here." />
          ) : (
            <ul className="space-y-3">
              {oldestPending.map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{o.patientName}</p>
                    <p className="text-xs text-slate-500">
                      {orderCode(o.id)} · {plural(o.itemCount, 'item')} · {waitingFor(o.createdAt)}
                    </p>
                  </div>
                  <span className="text-sm font-medium">{rupees(o.totalAmount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Low stock" action={viewAll('/pharmacy/medicines')}>
          <StockTable
            items={lowStock}
            empty="Stock levels look fine"
            render={(m) => (m.stock === 0 ? <Badge tone="red">Out of stock</Badge> : <Badge tone="amber">{m.stock} left</Badge>)}
          />
        </Card>
        <Card title="Expiry watch" action={viewAll('/pharmacy/medicines')}>
          <StockTable
            items={expiring}
            empty="Nothing expires in the next 30 days"
            render={(m) =>
              m.expiryDate < today ? (
                <Badge tone="red">Expired {longDate(m.expiryDate)}</Badge>
              ) : (
                <Badge tone="amber">Expires {longDate(m.expiryDate)}</Badge>
              )
            }
          />
        </Card>
      </div>
    </div>
  );
}

export default function PharmacyDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/dashboard/pharmacy');

  return (
    <div>
      <PageHeader title={`Welcome, ${user.name.split(' ')[0]}`} subtitle="Stock and orders" />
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
