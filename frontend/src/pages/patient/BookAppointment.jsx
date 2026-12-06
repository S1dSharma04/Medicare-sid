import { useState } from 'react';
import { useParams } from 'react-router';
import { CalendarCheck2 } from 'lucide-react';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import PageHeader from '../../components/PageHeader.jsx';
import Calendar from '../../components/Calendar.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import { Field, Select } from '../../components/ui/Field.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/States.jsx';
import { formatDate, formatTime, rupees, appointmentCode, initials } from '../../utils/format.js';

function SlotGrid({ slots, value, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {slots.map((s) => {
        const selected = s.time === value;
        const disabled = s.status !== 'available';
        return (
          <button
            key={s.time}
            type="button"
            disabled={disabled}
            onClick={() => onChange(s.time)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              selected
                ? 'border-brand-600 bg-brand-600 text-white'
                : disabled
                  ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                  : 'border-brand-500/40 text-brand-700 hover:bg-brand-50'
            }`}
          >
            {formatTime(s.time)}
            {s.status === 'booked' && <span className="block text-[11px] font-normal">Booked</span>}
          </button>
        );
      })}
    </div>
  );
}

function Confirmation({ appointment, rescheduled }) {
  return (
    <Card className="mx-auto max-w-lg text-center">
      <CalendarCheck2 className="mx-auto h-10 w-10 text-brand-600" />
      <h2 className="mt-3 text-lg font-semibold">{rescheduled ? 'Appointment rescheduled' : 'Appointment confirmed'}</h2>
      <p className="mt-1 text-sm text-slate-500">Booking ID {appointmentCode(appointment.id)}</p>
      <dl className="mt-6 space-y-2 rounded-lg bg-slate-50 p-4 text-left text-sm">
        <div className="flex justify-between"><dt className="text-slate-500">Doctor</dt><dd className="font-medium">{appointment.doctor.name}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">When</dt><dd className="font-medium">{formatDate(appointment.date)}, {formatTime(appointment.time)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Consultation fee</dt><dd className="font-medium">{rupees(appointment.doctor.consultationFee)}</dd></div>
      </dl>
      <p className="mt-4 text-xs text-slate-400">Please arrive 10 minutes early. Pay the fee at the reception.</p>
      <div className="mt-6 flex justify-center gap-2">
        <ButtonLink to="/patient/appointments">My appointments</ButtonLink>
        <ButtonLink to="/patient" variant="outline">Back to dashboard</ButtonLink>
      </div>
    </Card>
  );
}

export default function BookAppointment() {
  const { doctorId: doctorParam, appointmentId } = useParams();
  const rescheduling = Boolean(appointmentId);

  const existing = useApi(rescheduling ? `/appointments/${appointmentId}` : null);
  const [pickedDoctor, setPickedDoctor] = useState(doctorParam ?? '');
  const doctorId = rescheduling ? existing.data?.doctor.id : pickedDoctor;

  const doctorList = useApi(!doctorParam && !rescheduling ? '/doctors' : null, { limit: 50, sort: 'rating' });
  const doctor = useApi(doctorId ? `/doctors/${doctorId}` : null);

  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  const slots = useApi(doctorId && date ? `/doctors/${doctorId}/slots` : null, { date });

  const chooseDoctor = (id) => {
    setPickedDoctor(id);
    setDate('');
    setTime('');
  };

  const submit = async () => {
    setFormError('');
    if (!date || !time) return setFormError('Pick a date and a time slot');
    if (!rescheduling && reason.trim().length < 3) return setFormError('Tell the doctor briefly why you are visiting');

    setSubmitting(true);
    try {
      const res = rescheduling
        ? await api.patch(`/appointments/${appointmentId}/reschedule`, { date, time })
        : await api.post('/appointments', { doctorId: Number(doctorId), date, time, reason: reason.trim() });
      setConfirmed(res.data);
    } catch (err) {
      setFormError(errorMessage(err));
      if (err.response?.status === 409) {
        setTime('');
        slots.reload();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) return <Confirmation appointment={confirmed} rescheduled={rescheduling} />;
  if (existing.loading) return <Loading />;
  if (existing.error) return <ErrorState message={existing.error} />;

  const d = doctor.data;
  const freeCount = slots.data?.slots.filter((s) => s.status === 'available').length ?? 0;

  return (
    <div>
      <PageHeader
        title={rescheduling ? 'Reschedule appointment' : 'Book an appointment'}
        subtitle={
          rescheduling
            ? `Currently ${formatDate(existing.data.date)} at ${formatTime(existing.data.time)}`
            : 'Slots are live: a slot someone else books disappears for everyone'
        }
      />

      {!doctorParam && !rescheduling && (
        <Card title="1. Choose a doctor" className="mb-4">
          {doctorList.loading ? (
            <Loading />
          ) : doctorList.error ? (
            <ErrorState message={doctorList.error} onRetry={doctorList.reload} />
          ) : (
            <Select name="doctor" value={pickedDoctor} onChange={(e) => chooseDoctor(e.target.value)}>
              <option value="">Select a doctor…</option>
              {doctorList.data.items.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}, {doc.specialization} ({rupees(doc.consultationFee)})
                </option>
              ))}
            </Select>
          )}
        </Card>
      )}

      {doctorId && doctor.loading && <Loading label="Loading doctor…" />}
      {doctor.error && <ErrorState message={doctor.error} />}

      {d && (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-100 font-semibold text-brand-700">{initials(d.name)}</div>
            <div>
              <p className="font-semibold">{d.name}</p>
              <p className="text-sm text-slate-500">
                {d.specialization} · {d.experienceYears} yrs · {rupees(d.consultationFee)}
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Pick a date">
              <Calendar
                value={date}
                workingDays={d.timings.days}
                onChange={(v) => {
                  setDate(v);
                  setTime('');
                  setFormError('');
                }}
              />
            </Card>

            <Card title={date ? `Available slots, ${formatDate(date)}` : 'Available slots'}>
              {!date ? (
                <p className="py-8 text-center text-sm text-slate-500">Pick a date to see open slots.</p>
              ) : slots.loading ? (
                <Loading label="Checking slots…" />
              ) : slots.error ? (
                <ErrorState message={slots.error} onRetry={slots.reload} />
              ) : freeCount === 0 ? (
                <EmptyState title="No free slots" message="This day is fully booked. Try another date." />
              ) : (
                <SlotGrid slots={slots.data.slots} value={time} onChange={setTime} />
              )}

              {!rescheduling && (
                <div className="mt-5">
                  <Field label="Reason for visit" htmlFor="reason">
                    <textarea
                      id="reason"
                      rows={3}
                      maxLength={500}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Chest pain since 2 days"
                      className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                    />
                  </Field>
                </div>
              )}
            </Card>
          </div>

          <div className="sticky bottom-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-5 py-4 text-white">
            <div className="text-sm">
              <p className="font-medium">
                {d.name}
                {date && ` · ${formatDate(date)}`}
                {time && `, ${formatTime(time)}`} · {rupees(d.consultationFee)}
              </p>
              {formError ? (
                <p role="alert" className="mt-0.5 text-red-300">{formError}</p>
              ) : (
                <p className="mt-0.5 text-slate-400">The slot is held only once you confirm.</p>
              )}
            </div>
            <Button onClick={submit} loading={submitting} disabled={!date || !time}>
              {rescheduling ? 'Confirm new time' : 'Confirm booking'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
