import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AlertTriangle, ArrowLeft, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Loading, ErrorState } from '../../components/States.jsx';
import MedicinePicker, { StockBadge } from '../../components/prescriptions/MedicinePicker.jsx';
import { formatDate, formatTime, todayStr, rxCode } from '../../utils/format.js';

const suggestions = {
  dose: ['1 tab', '2 tab', '1 cap', '5 ml', '10 ml', 'Apply locally'],
  frequency: ['Once daily', 'Twice daily', 'Thrice daily', 'Once at night', 'Before breakfast', 'SOS for pain'],
  duration: ['3 days', '5 days', '7 days', '14 days', '30 days'],
};

const cell = 'h-9 w-full rounded-md border px-2 text-sm outline-none focus:border-brand-500';

let rowKey = 0;
const newRow = (medicine, values = {}) => ({
  key: ++rowKey,
  medicine,
  dose: values.dose ?? '1 tab',
  frequency: values.frequency ?? 'Twice daily',
  duration: values.duration ?? '5 days',
  quantity: values.quantity ?? 10,
});

function validate(rows) {
  const errors = {};
  rows.forEach((r) => {
    const e = {};
    for (const f of ['dose', 'frequency', 'duration']) if (!String(r[f]).trim()) e[f] = true;
    const q = Number(r.quantity);
    if (!Number.isInteger(q) || q < 1 || q > 500) e.quantity = true;
    if (Object.keys(e).length) errors[r.key] = e;
  });
  return errors;
}

function PatientPanel({ appt }) {
  const p = appt.patient;
  return (
    <Card title="Patient">
      <p className="font-semibold">{p.name}</p>
      <p className="text-sm text-slate-500">{[p.age && `${p.age} yrs`, p.gender, p.bloodGroup].filter(Boolean).join(' · ')}</p>
      {p.allergies ? (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Allergic to {p.allergies}
        </p>
      ) : (
        <p className="mt-3 text-sm text-slate-500">No known allergies</p>
      )}
      <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
        <div>
          <dt className="text-slate-500">Visit</dt>
          <dd>{formatDate(appt.date)}, {formatTime(appt.time)} <StatusBadge status={appt.status} /></dd>
        </div>
        <div>
          <dt className="text-slate-500">Complaint</dt>
          <dd>{appt.reason || '—'}</dd>
        </div>
      </dl>
    </Card>
  );
}

export default function PrescriptionEditor() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const appt = useApi(`/appointments/${appointmentId}`);
  const rxId = appt.data?.prescriptionId;
  const existing = useApi(rxId ? `/prescriptions/${rxId}` : null);

  const [rows, setRows] = useState([]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);

  // load the saved prescription into the form once
  useEffect(() => {
    if (!existing.data) return;
    setNotes(existing.data.notes ?? '');
    setRows(existing.data.items.map((i) => newRow(i.medicine, i)));
  }, [existing.data]);

  const updateRow = (key, field, value) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
    setErrors((e) => (e[key] ? { ...e, [key]: { ...e[key], [field]: false } } : e));
  };

  const completeVisit = async () => {
    setCompleting(true);
    setFormError('');
    try {
      await api.patch(`/appointments/${appointmentId}/status`, { status: 'COMPLETED' });
      appt.reload();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setCompleting(false);
    }
  };

  const save = async () => {
    setFormError('');
    if (rows.length === 0) return setFormError('Add at least one medicine');
    const found = validate(rows);
    setErrors(found);
    if (Object.keys(found).length) return setFormError('Fill in dose, frequency, duration and a quantity between 1 and 500 for each medicine');

    const body = {
      notes: notes.trim(),
      items: rows.map((r) => ({
        medicineId: r.medicine.id, dose: r.dose.trim(), frequency: r.frequency.trim(), duration: r.duration.trim(), quantity: Number(r.quantity),
      })),
    };
    setSaving(true);
    try {
      const res = rxId
        ? await api.put(`/prescriptions/${rxId}`, body)
        : await api.post('/prescriptions', { appointmentId: Number(appointmentId), ...body });
      navigate(`/doctor/prescriptions/${res.data.id}`);
    } catch (err) {
      setFormError(errorMessage(err));
      setSaving(false);
    }
  };

  if (appt.loading || existing.loading) return <Loading />;
  if (appt.error) return <ErrorState message={appt.error} onRetry={appt.reload} />;
  if (existing.error) return <ErrorState message={existing.error} onRetry={existing.reload} />;

  const a = appt.data;
  const back = (
    <ButtonLink to="/doctor/queue" variant="ghost" size="sm" className="mb-2 -ml-3">
      <ArrowLeft className="h-4 w-4" /> Back to queue
    </ButtonLink>
  );

  if (a.status !== 'COMPLETED') {
    const canComplete = a.status === 'CONFIRMED' && a.date <= todayStr();
    return (
      <div className="mx-auto max-w-xl">
        {back}
        <Card>
          <p className="font-medium">Complete the visit first</p>
          <p className="mt-1 text-sm text-slate-500">
            {canComplete
              ? `${a.patient.name}'s visit is still open. Mark it complete once you've seen them, then write the prescription.`
              : `This visit is ${a.status.toLowerCase().replace('_', '-')}, so a prescription can't be written for it.`}
          </p>
          {formError && <p role="alert" className="mt-3 text-sm text-red-600">{formError}</p>}
          {canComplete && <Button className="mt-4" loading={completing} onClick={completeVisit}>Mark visit complete</Button>}
        </Card>
      </div>
    );
  }

  return (
    <div>
      {back}
      <PageHeader
        title={rxId ? `Edit prescription ${rxCode(rxId)}` : 'Write prescription'}
        subtitle={`For ${a.patient.name}, visit on ${formatDate(a.date)}`}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Medicines">
            <MedicinePicker
              exclude={rows.map((r) => r.medicine.id)}
              onPick={(m) => setRows((rs) => [...rs, newRow(m)])}
            />

            {rows.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Search above and pick medicines from the pharmacy master list.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {rows.map((r, i) => {
                  const e = errors[r.key] ?? {};
                  const border = (f) => (e[f] ? 'border-red-400' : 'border-slate-300');
                  return (
                    <div key={r.key} className="rounded-lg border border-slate-200 p-3">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="text-sm text-slate-400">{i + 1}.</span>
                        <span className="font-medium">{r.medicine.name}</span>
                        <StockBadge medicine={r.medicine} />
                        <button
                          type="button"
                          onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                          className="ml-auto rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${r.medicine.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1.4fr_1fr_5rem]">
                        {['dose', 'frequency', 'duration'].map((f) => (
                          <label key={f} className="text-xs text-slate-500">
                            {f[0].toUpperCase() + f.slice(1)}
                            <input
                              list={`rx-${f}`}
                              value={r[f]}
                              maxLength={50}
                              onChange={(ev) => updateRow(r.key, f, ev.target.value)}
                              className={`${cell} mt-0.5 text-ink ${border(f)}`}
                            />
                          </label>
                        ))}
                        <label className="text-xs text-slate-500">
                          Qty
                          <input
                            type="number"
                            min="1"
                            max="500"
                            value={r.quantity}
                            onChange={(ev) => updateRow(r.key, 'quantity', ev.target.value)}
                            className={`${cell} mt-0.5 text-ink ${border('quantity')}`}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {Object.entries(suggestions).map(([f, list]) => (
              <datalist key={f} id={`rx-${f}`}>
                {list.map((s) => <option key={s} value={s} />)}
              </datalist>
            ))}
          </Card>

          <Card title="Advice">
            <textarea
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Drink warm water. Review after 3 days if fever persists."
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              aria-label="Advice for the patient"
            />
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {formError && <p role="alert" className="mr-auto text-sm text-red-600">{formError}</p>}
            {rxId && <ButtonLink to={`/doctor/prescriptions/${rxId}`} variant="outline">Cancel</ButtonLink>}
            <Button onClick={save} loading={saving}>{rxId ? 'Save changes' : 'Save prescription'}</Button>
          </div>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <PatientPanel appt={a} />
        </div>
      </div>
    </div>
  );
}
