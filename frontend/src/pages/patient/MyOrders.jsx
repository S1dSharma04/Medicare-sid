import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import OrderCard from '../../components/pharmacy/OrderCard.jsx';
import { orderCode } from '../../utils/format.js';

export default function MyOrders() {
  const [params] = useSearchParams();
  const placed = Number(params.get('placed')) || null;
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  const { data, loading, error, reload } = useApi('/orders', { page, limit: 10 });

  const cancel = async (order) => {
    if (!window.confirm(`Cancel ${orderCode(order.id)}? The medicines go back on the shelf.`)) return;
    setBusy(order.id);
    try {
      await api.patch(`/orders/${order.id}/cancel`);
      toast.success(`${orderCode(order.id)} cancelled`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader title="My orders" actions={<ButtonLink to="/patient/pharmacy">Order medicines</ButtonLink>} />

      {placed && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> Order {orderCode(placed)} placed. We'll keep it ready at the pharmacy counter.
        </p>
      )}

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Card><EmptyState title="No orders yet" message="Medicines you order from the pharmacy show up here." /></Card>
      ) : (
        <>
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {data.items.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                highlight={o.id === placed}
                rxBase="/patient/prescriptions"
                actions={
                  o.status === 'PENDING' && (
                    <Button variant="subtleDanger" size="sm" loading={busy === o.id} onClick={() => cancel(o)}>
                      Cancel order
                    </Button>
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
