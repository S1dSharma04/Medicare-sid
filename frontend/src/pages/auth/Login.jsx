import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronRight, Stethoscope, UserRound, ShieldCheck, Pill } from 'lucide-react';
import AuthShell from './AuthShell.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { errorMessage } from '../../api/client.js';

const roles = [
  { value: 'PATIENT', label: 'Patient', icon: UserRound },
  { value: 'DOCTOR', label: 'Doctor', icon: Stethoscope },
  { value: 'ADMIN', label: 'Admin', icon: ShieldCheck },
  { value: 'PHARMACIST', label: 'Pharmacist', icon: Pill },
];

// seeded accounts, only shown while running the dev server so reviewers can sign in quickly
const demoAccounts = {
  PATIENT: ['priya@medicare.in', 'patient123'],
  DOCTOR: ['dr.rao@medicare.in', 'doctor123'],
  ADMIN: ['admin@medicare.in', 'admin123'],
  PHARMACIST: ['pharma@medicare.in', 'pharma123'],
};

const schema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  role: z.enum(['PATIENT', 'DOCTOR', 'ADMIN', 'PHARMACIST']),
});

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', role: 'PATIENT' },
  });
  const selectedRole = watch('role');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values);
      const from = location.state?.from;
      navigate(from && from.startsWith(homeFor[user.role]) ? from : homeFor[user.role], { replace: true });
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  const fillDemo = (role) => {
    const [email, password] = demoAccounts[role];
    setValue('role', role);
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  const roleCards = (
    <ul className="space-y-3">
      {roles.map(({ value, label, icon: Icon }) => (
        <li key={value}>
          <button
            type="button"
            onClick={() => setValue('role', value)}
            className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium transition-colors ${
              selectedRole === value ? 'bg-white text-brand-700' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="flex-1">{label}</span>
            <ChevronRight className="h-4 w-4 opacity-60" />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <AuthShell aside={roleCards}>
      <h2 className="text-2xl font-semibold">Welcome back</h2>
      <p className="mt-1 text-sm text-slate-500">Sign in to continue to MediCare</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-4">
        <Input label="Email address" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
        <Input label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Select label="Signing in as" error={errors.role?.message} {...register('role')}>
          {roles.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </Select>

        {serverError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>
        )}

        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New patient?{' '}
        <Link to="/register" className="font-medium text-brand-600 hover:underline">Create an account</Link>
      </p>

      {import.meta.env.DEV && (
        <div className="mt-8 rounded-lg border border-brand-100 bg-brand-50 p-4 text-sm">
          <p className="font-medium text-brand-700">Demo accounts (seed data)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => fillDemo(r.value)}
                className="rounded-md border border-brand-100 bg-white px-2.5 py-1 text-xs text-brand-700 hover:border-brand-500"
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
