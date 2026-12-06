import { useState } from 'react';
import api, { errorMessage } from '../../api/client.js';
import Button from '../ui/Button.jsx';
import { Input, Select } from '../ui/Field.jsx';
import { todayStr, addDays, rupees } from '../../utils/format.js';

const WINDOW_DAYS = 30;

// Patients book one chosen test; doctors pick from `tests` and order it against a prescription.
export default function LabBookingForm({ test, tests, prescriptionId, onDone, onCancel }) {
  const today = todayStr();
  const [labTestId, setLabTestId] = useState(test?.id ?? '');
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const chosen = test ?? tests?.find((t) => t.id === Number(labTestId));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/lab-bookings', { labTestId: Number(labTestId), date, ...(prescriptionId && { prescriptionId }) });
      onDone(res.data);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {test ? (
        <div>
          <p className="font-medium">{test.name}</p>
          {test.description && <p className="mt-0.5 text-sm text-slate-500">{test.description}</p>}
        </div>
      ) : (
        <Select label="Test" name="labTestId" value={labTestId} onChange={(e) => setLabTestId(e.target.value)} required>
          <option value="">Choose a test</option>
          {tests?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
      )}
      <Input
        label={prescriptionId ? 'Sample on' : 'Visit the lab on'}
        type="date"
        name="date"
        min={today}
        max={addDays(today, WINDOW_DAYS)}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        hint={`Up to ${WINDOW_DAYS} days ahead`}
        required
      />
      {chosen && (
        <p className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className="text-slate-500">Price · report in about {chosen.turnaroundHours} h</span>
          <span className="font-medium">{rupees(chosen.price)}</span>
        </p>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving} disabled={!labTestId || !date}>{prescriptionId ? 'Order test' : 'Confirm booking'}</Button>
      </div>
    </form>
  );
}
