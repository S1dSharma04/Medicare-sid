import { Link } from 'react-router';
import { StatusBadge } from '../ui/Badge.jsx';
import { orderCode, rxCode, rupees, istDate, longDate } from '../../utils/format.js';

export default function OrderCard({ order, showPatient = false, rxBase, actions, highlight = false }) {
  const placedAt = new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  return (
    <article className={`rounded-xl border bg-white p-4 ${highlight ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200'}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-semibold">{orderCode(order.id)}</p>
          <p className="text-xs text-slate-500">{longDate(istDate(order.createdAt))}, {placedAt}</p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      {showPatient && (
        <p className="mt-2 text-sm">
          <span className="font-medium">{order.patient.name}</span>
          <span className="text-slate-500"> · {order.patient.phone}</span>
        </p>
      )}
      {order.prescription && (
        <p className="mt-1 text-xs text-slate-500">
          For{' '}
          {rxBase ? <Link to={`${rxBase}/${order.prescription.id}`} className="text-brand-600 hover:underline">{rxCode(order.prescription.id)}</Link> : rxCode(order.prescription.id)}
          {' '}by {order.prescription.doctorName}
        </p>
      )}

      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3">
            <span>{i.medicine.name} <span className="text-slate-400">× {i.quantity}</span></span>
            <span className="text-slate-600">{rupees(i.lineTotal)}</span>
          </li>
        ))}
      </ul>

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="font-semibold">Total {rupees(order.totalAmount)}</span>
        {actions}
      </footer>
    </article>
  );
}
