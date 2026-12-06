import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { FileText, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/States.jsx';
import QtyStepper from '../../components/pharmacy/QtyStepper.jsx';
import { rupees, rxCode } from '../../utils/format.js';

export default function Cart() {
  const cart = useCart();
  const navigate = useNavigate();
  const skipped = useLocation().state?.skipped ?? [];
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  const placeOrder = async () => {
    setPlacing(true);
    setError('');
    try {
      const res = await api.post('/orders', {
        items: cart.items.map((i) => ({ medicineId: i.medicine.id, quantity: i.quantity })),
        ...(cart.prescriptionId && { prescriptionId: cart.prescriptionId }),
      });
      cart.clear();
      navigate(`/patient/orders?placed=${res.data.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setPlacing(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div>
        <PageHeader title="Cart" />
        <Card>
          <EmptyState
            title="Your cart is empty"
            message="Add medicines from the pharmacy, or order straight from one of your prescriptions."
            action={<ButtonLink to="/patient/pharmacy" size="sm">Browse pharmacy</ButtonLink>}
          />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Cart" subtitle="Stock is reserved only when you place the order" />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {skipped.length > 0 && (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Not added, currently unavailable at the pharmacy: {skipped.join(', ')}
            </p>
          )}
          {cart.prescriptionId && (
            <p className="mb-4 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">
              <FileText className="h-4 w-4" /> Ordering against prescription {rxCode(cart.prescriptionId)}
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {cart.items.map(({ medicine, quantity }) => (
              <li key={medicine.id} className="flex flex-wrap items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{medicine.name}</p>
                  <p className="text-xs text-slate-500">{medicine.category} · {rupees(medicine.price)} each</p>
                </div>
                <QtyStepper value={quantity} max={Math.min(medicine.stock, 100)} onChange={(q) => cart.setQuantity(medicine.id, q)} label={`Quantity of ${medicine.name}`} />
                <span className="w-20 text-right font-medium">{rupees(quantity * Number(medicine.price))}</span>
                <button onClick={() => cart.remove(medicine.id)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${medicine.name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Summary" className="self-start">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Items</dt><dd>{cart.count}</dd></div>
            <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-semibold"><dt>Total</dt><dd>{rupees(cart.total)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">Pay at the pharmacy counter when you collect your order.</p>
          {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <Button className="mt-4 w-full" loading={placing} onClick={placeOrder}>Place order</Button>
          <ButtonLink to="/patient/pharmacy" variant="ghost" className="mt-2 w-full">Continue shopping</ButtonLink>
        </Card>
      </div>
    </div>
  );
}
