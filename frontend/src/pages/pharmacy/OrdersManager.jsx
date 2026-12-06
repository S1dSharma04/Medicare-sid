import { useEffect, useState } from 'react';
import { PackageCheck, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import OrderCard from '../../components/pharmacy/OrderCard.jsx';
import { orderCode } from '../../utils/format.js';

const tabs = [
  { key: 'PENDING', label: 'To fulfil' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: '', label: 'All' },
];

const rxBase = { PHARMACIST: '/pharmacy/prescriptions', ADMIN: '/admin/prescriptions' };

export default function OrdersManager() {
  const { user } = useAuth();
  const [status, setStatus] = useState('PENDING');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  useEffect(() => setPage(1), [q, status]);

  const { data, loading, error, reload } = useApi('/orders', { page, limit: 12, ...(status && { status }), ...(q && { q }) });

  const act = async (order, action) => {
    const prompt = action === 'deliver'
      ? `Hand over ${orderCode(order.id)} to ${order.patient.name}?`
      : `Cancel ${orderCode(order.id)}? Its medicines go back into stock.`;
    if (!window.confirm(prompt)) return;
    setBusy(`${order.id}-${action}`);
    try {
      await api.patch(`/orders/${order.id}/${action}`);
      toast.success(`${orderCode(order.id)} ${action === 'deliver' ? 'handed over' : 'cancelled'}`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader title="Orders" subtitle="Medicine orders placed by patients" />

      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setStatus(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${status === t.key ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500 hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search patient, medicine or order no. (ORD-12)"
          className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500"
        />
      </div>

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Card>
          <EmptyState title={status === 'PENDING' && !q ? 'Nothing to fulfil' : 'No orders found'} message={status === 'PENDING' && !q ? 'New orders from patients show up here.' : undefined} />
        </Card>
      ) : (
        <>
          <div className="grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {data.items.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                showPatient
                rxBase={rxBase[user.role]}
                actions={
                  o.status === 'PENDING' && (
                    <div className="flex gap-1">
                      <Button variant="subtleDanger" size="sm" loading={busy === `${o.id}-cancel`} onClick={() => act(o, 'cancel')}>
                        Cancel
                      </Button>
                      <Button size="sm" loading={busy === `${o.id}-deliver`} onClick={() => act(o, 'deliver')}>
                        <PackageCheck className="h-4 w-4" /> Mark delivered
                      </Button>
                    </div>
                  )
                }
              />
            ))}
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  );
}
