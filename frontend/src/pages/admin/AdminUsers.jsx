import { useEffect, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import useDebounced from '../../hooks/useDebounced.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Pagination from '../../components/Pagination.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import UserForm from '../../components/admin/UserForm.jsx';
import { istDate, longDate } from '../../utils/format.js';

const tabs = [
  ['', 'Everyone'],
  ['DOCTOR', 'Doctors'],
  ['PATIENT', 'Patients'],
  ['PHARMACIST', 'Pharmacists'],
  ['ADMIN', 'Admins'],
];
const roleTone = { DOCTOR: 'brand', PATIENT: 'gray', PHARMACIST: 'blue', ADMIN: 'amber' };

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { mode: 'add' } or { mode: 'edit', id }
  const [busy, setBusy] = useState(null);
  useEffect(() => setPage(1), [q, role, active]);

  const { data, loading, error, reload } = useApi('/users', { page, limit: 15, ...(role && { role }), ...(active && { active }), ...(q && { q }) });
  // the list only carries a summary; the edit form needs the full profile
  const editing = useApi(dialog?.mode === 'edit' ? `/users/${dialog.id}` : null);

  const toggle = async (u) => {
    if (u.isActive && !window.confirm(`Deactivate ${u.name}? They won't be able to sign in${u.role === 'DOCTOR' ? ' and will disappear from doctor search' : ''}.`)) return;
    setBusy(u.id);
    try {
      await api.patch(`/users/${u.id}/status`, { isActive: !u.isActive });
      toast.success(`${u.name} ${u.isActive ? 'deactivated' : 'reactivated'}`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const saved = (u) => {
    toast.success(dialog.mode === 'edit' ? `${u.name} updated` : `${u.name} can now sign in as ${u.role.toLowerCase()}`);
    setDialog(null);
    reload();
  };

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Staff accounts, patients and access"
        actions={<Button onClick={() => setDialog({ mode: 'add' })}><Plus className="h-4 w-4" /> Add user</Button>}
      />

      <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setRole(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${role === key ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500 hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or phone"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <select value={active} onChange={(e) => setActive(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm" aria-label="Status">
          <option value="">Active and inactive</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Phone</th>
                  <th className="px-4 py-2 font-medium">Role</th>
                  <th className="px-4 py-2 font-medium">Joined</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((u) => (
                  <tr key={u.id} className={u.isActive ? '' : 'bg-slate-50/60 text-slate-400'}>
                    <td className="px-4 py-3">
                      <p className={`font-medium ${u.isActive ? 'text-ink' : ''}`}>{u.name}{u.id === me.id && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">{u.phone}</td>
                    <td className="px-4 py-3">
                      <Badge tone={roleTone[u.role]}>{u.role.charAt(0) + u.role.slice(1).toLowerCase()}</Badge>
                      {u.doctor && <p className="mt-1 text-xs text-slate-500">{u.doctor.specialization}</p>}
                    </td>
                    <td className="px-4 py-3">{longDate(istDate(u.createdAt))}</td>
                    <td className="px-4 py-3">{u.isActive ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setDialog({ mode: 'edit', id: u.id })} aria-label={`Edit ${u.name}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {u.id !== me.id && (
                          <Button variant={u.isActive ? 'subtleDanger' : 'outline'} size="sm" loading={busy === u.id} onClick={() => toggle(u)}>
                            {u.isActive ? 'Deactivate' : 'Reactivate'}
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

      <Modal open={Boolean(dialog)} title={dialog?.mode === 'edit' ? 'Edit user' : 'Add user'} onClose={() => setDialog(null)} width="max-w-2xl">
        {dialog?.mode === 'add' && <UserForm onSaved={saved} onCancel={() => setDialog(null)} />}
        {dialog?.mode === 'edit' && (
          editing.data?.id !== dialog.id ? (
            editing.error ? <ErrorState message={editing.error} onRetry={editing.reload} /> : <Loading />
          ) : (
            <UserForm user={editing.data} onSaved={saved} onCancel={() => setDialog(null)} />
          )
        )}
      </Modal>
    </div>
  );
}
