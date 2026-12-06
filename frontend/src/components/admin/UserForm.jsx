import { useState } from 'react';
import { useForm } from 'react-hook-form';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import Button from '../ui/Button.jsx';
import { Field, Input, Select } from '../ui/Field.jsx';

const roles = [
  ['DOCTOR', 'Doctor'],
  ['PHARMACIST', 'Pharmacist'],
  ['PATIENT', 'Patient'],
  ['ADMIN', 'Admin'],
];
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const slotLengths = [10, 15, 20, 30, 45, 60];

const toForm = (user) => ({
  role: user?.role ?? 'DOCTOR',
  name: user?.name ?? '',
  email: user?.email ?? '',
  phone: user?.phone ?? '',
  password: '',
  doctor: {
    specialization: user?.doctor?.specialization ?? '',
    qualifications: user?.doctor?.qualifications ?? '',
    experienceYears: user?.doctor?.experienceYears ?? 0,
    consultationFee: user?.doctor?.consultationFee ?? '',
    bio: user?.doctor?.bio ?? '',
    days: (user?.doctor?.timings.days ?? [1, 2, 3, 4, 5, 6]).map(String),
    start: user?.doctor?.timings.start ?? '10:00',
    end: user?.doctor?.timings.end ?? '17:00',
    slotMinutes: String(user?.doctor?.timings.slotMinutes ?? 30),
    isAvailable: user?.doctor?.isAvailable ?? true,
  },
  patient: {
    age: user?.patient?.age ?? '',
    gender: user?.patient?.gender ?? '',
    bloodGroup: user?.patient?.bloodGroup ?? '',
    address: user?.patient?.address ?? '',
    allergies: user?.patient?.allergies ?? '',
    emergencyContact: user?.patient?.emergencyContact ?? '',
  },
});

function toPayload(v, editing, self) {
  const d = v.doctor;
  const p = v.patient;
  return {
    ...(!editing && { role: v.role, password: v.password }),
    name: v.name,
    ...(!self && { email: v.email }),
    phone: v.phone,
    ...(v.role === 'DOCTOR' && {
      doctor: {
        ...(!self && { specialization: d.specialization }),
        qualifications: d.qualifications,
        experienceYears: d.experienceYears,
        consultationFee: d.consultationFee,
        bio: d.bio || null,
        timings: { days: d.days.map(Number).sort(), start: d.start, end: d.end, slotMinutes: Number(d.slotMinutes) },
        ...(editing && { isAvailable: d.isAvailable }),
      },
    }),
    ...(v.role === 'PATIENT' && {
      patient: {
        age: p.age === '' ? null : Number(p.age),
        gender: p.gender || null,
        bloodGroup: p.bloodGroup || null,
        address: p.address || null,
        allergies: p.allergies || null,
        emergencyContact: p.emergencyContact || null,
      },
    }),
  };
}

// The server owns validation; its field errors ("doctor.timings.end") are mapped back onto the inputs.
const fieldFor = (key) => key.replace('doctor.timings.', 'doctor.');

// `self`: someone editing their own profile; email, role and specialization are the admin's to change
export default function UserForm({ user, self = false, onSaved, onCancel }) {
  const editing = Boolean(user);
  const [serverError, setServerError] = useState('');
  const specializations = useApi(self ? null : '/doctors/specializations');
  const { register, handleSubmit, watch, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: toForm(user) });
  const role = watch('role');
  const err = (path) => path.split('.').reduce((o, k) => o?.[k], errors)?.message;

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const body = toPayload(values, editing, self);
      const url = self ? '/auth/me' : editing ? `/users/${user.id}` : '/users';
      const res = editing ? await api.put(url, body) : await api.post(url, body);
      onSaved(res.data);
    } catch (e) {
      const fields = e.response?.data?.errors;
      if (fields) for (const [key, message] of Object.entries(fields)) setError(fieldFor(key), { message });
      setServerError(fields ? 'Please fix the highlighted fields' : errorMessage(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {editing ? (
        <p className="text-sm text-slate-500">
          Role: <span className="font-medium text-ink">{roles.find(([r]) => r === user.role)[1]}</span>
          {self && <> · Email: <span className="font-medium text-ink">{user.email}</span></>}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Role">
          {roles.map(([value, label]) => (
            <label key={value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${role === value ? 'border-brand-600 bg-brand-50 font-medium text-brand-700' : 'border-slate-300'}`}>
              <input type="radio" value={value} className="sr-only" {...register('role')} />
              {label}
            </label>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Full name" error={err('name')} required {...register('name')} />
        <Input label="Mobile number" type="tel" inputMode="numeric" maxLength={10} error={err('phone')} required {...register('phone')} />
        {!self && <Input label="Email" type="email" error={err('email')} required {...register('email')} />}
        {!editing && <Input label="Temporary password" type="text" autoComplete="off" hint="Share it with them; they can change it after signing in" error={err('password')} required {...register('password')} />}
      </div>

      {role === 'DOCTOR' && (
        <fieldset className="space-y-4 border-t border-slate-100 pt-4">
          <legend className="sr-only">Doctor profile</legend>
          <p className="text-sm font-medium">Practice</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {self ? (
              <Field label="Specialization" hint="Ask the admin to change this">
                <p className="flex h-[38px] items-center rounded-lg bg-slate-50 px-3 text-sm">{user.doctor.specialization}</p>
              </Field>
            ) : (
              <Input label="Specialization" list="specializations" error={err('doctor.specialization')} required {...register('doctor.specialization')} />
            )}
            <datalist id="specializations">
              {specializations.data?.map((s) => <option key={s.name} value={s.name} />)}
            </datalist>
            <Input label="Qualifications" placeholder="MBBS, MD" error={err('doctor.qualifications')} required {...register('doctor.qualifications')} />
            <Input label="Experience (years)" type="number" min="0" max="60" error={err('doctor.experienceYears')} {...register('doctor.experienceYears', { valueAsNumber: true })} />
            <Input label="Consultation fee (₹)" type="number" min="0" step="1" error={err('doctor.consultationFee')} required {...register('doctor.consultationFee', { valueAsNumber: true })} />
          </div>
          <Field label="About" htmlFor="doctor.bio" error={err('doctor.bio')}>
            <textarea id="doctor.bio" rows={2} className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500" {...register('doctor.bio')} />
          </Field>

          <p className="text-sm font-medium">Weekly timings</p>
          <Field error={err('doctor.days')}>
            <div className="flex flex-wrap gap-1.5">
              {weekdays.map((day, i) => (
                <label key={day} className="cursor-pointer">
                  <input type="checkbox" value={String(i)} className="peer sr-only" {...register('doctor.days')} />
                  <span className="block rounded-lg border border-slate-300 px-2.5 py-1 text-sm peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-100">
                    {day}
                  </span>
                </label>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-3 gap-4">
            <Input label="From" type="time" error={err('doctor.start')} required {...register('doctor.start')} />
            <Input label="To" type="time" error={err('doctor.end')} required {...register('doctor.end')} />
            <Select label="Slot length" error={err('doctor.slotMinutes')} {...register('doctor.slotMinutes')}>
              {slotLengths.map((m) => <option key={m} value={m}>{m} min</option>)}
            </Select>
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand-600" {...register('doctor.isAvailable')} />
              Taking new appointments
            </label>
          )}
        </fieldset>
      )}

      {role === 'PATIENT' && (
        <fieldset className="space-y-4 border-t border-slate-100 pt-4">
          <legend className="text-sm font-medium">Health details (optional)</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Age" type="number" min="0" max="120" error={err('patient.age')} {...register('patient.age')} />
            <Select label="Gender" error={err('patient.gender')} {...register('patient.gender')}>
              <option value="">—</option>
              <option>Female</option>
              <option>Male</option>
              <option>Other</option>
            </Select>
            <Select label="Blood group" error={err('patient.bloodGroup')} {...register('patient.bloodGroup')}>
              <option value="">—</option>
              {bloodGroups.map((b) => <option key={b}>{b}</option>)}
            </Select>
          </div>
          <Input label="Allergies" placeholder="e.g. Penicillin" error={err('patient.allergies')} {...register('patient.allergies')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Address" error={err('patient.address')} {...register('patient.address')} />
            <Input label="Emergency contact" type="tel" inputMode="numeric" maxLength={10} error={err('patient.emergencyContact')} {...register('patient.emergencyContact')} />
          </div>
        </fieldset>
      )}

      {serverError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}

      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={isSubmitting}>{editing ? 'Save changes' : 'Create account'}</Button>
      </div>
    </form>
  );
}
