import { useEffect, useState } from 'react';
import { Search, ShoppingCart } from 'lucide-react';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import { useCart } from '../../context/CartContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { StockBadge } from '../../components/prescriptions/MedicinePicker.jsx';
import QtyStepper from '../../components/pharmacy/QtyStepper.jsx';
import { rupees } from '../../utils/format.js';

function MedicineCard({ medicine }) {
  const cart = useCart();
  const [qty, setQty] = useState(1);
  const inCart = cart.quantityOf(medicine.id);
  const available = cart.canBuy(medicine);
  const room = Math.min(medicine.stock, 100) - inCart;

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-medium">{medicine.name}</h3>
          <p className="text-xs text-slate-500">{medicine.category}</p>
        </div>
        <StockBadge medicine={medicine} />
      </div>
      {medicine.description && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{medicine.description}</p>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="text-lg font-semibold">{rupees(medicine.price)}</span>
        {available && room > 0 ? (
          <div className="flex items-center gap-2">
            <QtyStepper value={Math.min(qty, room)} max={room} onChange={setQty} label={`Quantity of ${medicine.name}`} />
            <Button size="sm" className="h-9" onClick={() => { cart.add(medicine, Math.min(qty, room)); setQty(1); }}>
              Add
            </Button>
          </div>
        ) : (
          <span className="text-sm text-slate-400">{available ? 'Max in cart' : 'Unavailable'}</span>
        )}
      </div>
      {inCart > 0 && <p className="mt-2 text-xs font-medium text-brand-700">{inCart} in cart</p>}
    </article>
  );
}

export default function Pharmacy() {
  const cart = useCart();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [q, category]);

  const categories = useApi('/medicines/categories');
  const { data, loading, error, reload } = useApi('/medicines', { page, limit: 12, ...(q && { q }), ...(category && { category }) });

  return (
    <div className="pb-20">
      <PageHeader
        title="Pharmacy"
        subtitle="Order medicines for pickup at the hospital pharmacy"
        actions={<ButtonLink to="/patient/orders" variant="outline">My orders</ButtonLink>}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search medicines"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
          aria-label="Category"
        >
          <option value="">All categories</option>
          {categories.data?.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No medicines found" message="Try another name or category." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((m) => <MedicineCard key={m.id} medicine={m} />)}
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
        </>
      )}

      {cart.count > 0 && (
        <div className="fixed inset-x-4 bottom-4 z-20 lg:left-64">
          <ButtonLink to="/patient/cart" className="mx-auto flex h-12 w-full max-w-md justify-between bg-ink px-5 shadow-lg hover:bg-ink/90">
            <span className="flex items-center gap-2"><ShoppingCart className="h-4 w-4" /> View cart ({cart.count})</span>
            <span>{rupees(cart.total)}</span>
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
