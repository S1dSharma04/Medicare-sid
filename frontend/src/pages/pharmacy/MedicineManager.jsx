import { useEffect, useState } from 'react';
import { PackagePlus, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Input } from '../../components/ui/Field.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { StockBadge } from '../../components/prescriptions/MedicinePicker.jsx';
import MedicineForm from '../../components/pharmacy/MedicineForm.jsx';
import { rupees, longDate, todayStr, addDays } from '../../utils/format.js';

const tabs = [
  { key: '', label: 'All' },
  { key: 'low', label: 'Low stock', count: 'lowStock', tone: 'amber' },
  { key: 'out', label: 'Out of stock', count: 'outOfStock', tone: 'red' },
  { key: 'expiring', label: 'Expiring in 30 days', count: 'expiringSoon', tone: 'amber' },
  { key: 'expired', label: 'Expired', count: 'expired', tone: 'red' },
  { key: 'deleted', label: 'Deleted' },
];

function ExpiryCell({ date }) {
  const today = todayStr();
  const tone = date < today ? 'text-red-600 font-medium' : date <= addDays(today, 30) ? 'text-amber-700' : 'text-slate-600';
  return <span className={tone}>{longDate(date)}</span>;
}

function RestockForm({ medicine, onDone, onCancel }) {
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const n = Number.parseInt(quantity, 10);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.patch(`/medicines/${medicine.id}/restock`, { quantity: n });
      onDone(res.data);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">
        <span className="font-medium text-ink">{medicine.name}</span> has {medicine.stock} units on the shelf.
      </p>
      <Input label="Units received" type="number" min="1" max="10000" step="1" autoFocus value={quantity} onChange={(e) => setQuantity(e.target.value)} error={error} />
      {n > 0 && <p className="text-sm text-slate-500">New stock will be {medicine.stock + n} units.</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving} disabled={!(n > 0)}>Add stock</Button>
      </div>
    </form>
  );
}

export default function MedicineManager() {
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { type: 'add' | 'edit' | 'restock', medicine }
  useEffect(() => setPage(1), [q, category, tab]);

  const alerts = useApi('/medicines/alerts');
  const categories = useApi('/medicines/categories');
  const params = {
    page,
    limit: 15,
    ...(q && { q }),
    ...(category && { category }),
    ...(tab === 'deleted' ? { inactive: 'true' } : tab && { alert: tab }),
  };
  const { data, loading, error, reload } = useApi('/medicines', params);

  const refresh = (message) => {
    setDialog(null);
    toast.success(message);
    reload();
    alerts.reload();
    categories.reload();
  };

  const toggleActive = async (m) => {
    if (m.isActive && !window.confirm(`Remove ${m.name} from the pharmacy? Old prescriptions and orders keep it, and you can restore it later.`)) return;
    try {
      await api[m.isActive ? 'delete' : 'patch'](m.isActive ? `/medicines/${m.id}` : `/medicines/${m.id}/restore`);
      refresh(m.isActive ? `${m.name} removed` : `${m.name} restored`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const close = () => setDialog(null);

  return (
    <div>
      <PageHeader
        title="Medicines"
        subtitle="Stock, prices and expiry for the hospital pharmacy"
        actions={<Button onClick={() => setDialog({ type: 'add' })}><Plus className="h-4 w-4" /> Add medicine</Button>}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tabs.filter((t) => t.count).map((t) => {
          const n = alerts.data?.[t.count];
          return (
            <button
              key={t.key}
              onClick={() => setTab(tab === t.key ? '' : t.key)}
              className={`rounded-xl border bg-white p-4 text-left transition-colors hover:border-slate-300 ${tab === t.key ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200'}`}
            >
              <p className="text-xs text-slate-500">{t.label}</p>
              <p className={`mt-1 text-2xl font-semibold ${n ? (t.tone === 'red' ? 'text-red-600' : 'text-amber-600') : 'text-ink'}`}>{n ?? '–'}</p>
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t.key ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500 hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or category"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm" aria-label="Category">
          <option value="">All categories</option>
          {categories.data?.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState title="No medicines here" message={tab || q || category ? 'Nothing matches these filters.' : 'Add the first medicine to the catalogue.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Medicine</th>
                  <th className="px-4 py-2 text-right font-medium">Price</th>
                  <th className="px-4 py-2 font-medium">Stock</th>
                  <th className="px-4 py-2 font-medium">Expiry</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((m) => (
                  <tr key={m.id} className={m.isActive ? '' : 'text-slate-400'}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.category}</p>
                    </td>
                    <td className="px-4 py-3 text-right">{rupees(m.price)}</td>
                    <td className="px-4 py-3">{m.isActive ? <StockBadge medicine={m} /> : <Badge>Deleted · {m.stock}</Badge>}</td>
                    <td className="px-4 py-3"><ExpiryCell date={m.expiryDate} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {m.isActive ? (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => setDialog({ type: 'restock', medicine: m })}>
                              <PackagePlus className="h-4 w-4" /> Restock
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDialog({ type: 'edit', medicine: m })} aria-label={`Edit ${m.name}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" className="hover:text-red-600" onClick={() => toggleActive(m)} aria-label={`Delete ${m.name}`}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => toggleActive(m)}>
                            <RotateCcw className="h-4 w-4" /> Restore
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-3">
              <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
            </div>
          </div>
        )}
      </section>

      <Modal open={dialog?.type === 'add' || dialog?.type === 'edit'} title={dialog?.type === 'edit' ? 'Edit medicine' : 'Add medicine'} onClose={close}>
        {dialog && dialog.type !== 'restock' && (
          <MedicineForm
            medicine={dialog.medicine ?? null}
            categories={categories.data ?? []}
            onCancel={close}
            onSaved={(m) => refresh(dialog.type === 'edit' ? `${m.name} updated` : `${m.name} added`)}
          />
        )}
      </Modal>
      <Modal open={dialog?.type === 'restock'} title="Restock" onClose={close} width="max-w-sm">
        {dialog?.type === 'restock' && (
          <RestockForm medicine={dialog.medicine} onCancel={close} onDone={(m) => refresh(`${m.name} now has ${m.stock} units`)} />
        )}
      </Modal>
    </div>
  );
}
