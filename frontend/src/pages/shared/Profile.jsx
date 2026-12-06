import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client.js';
import useApi from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { Loading, ErrorState } from '../../components/States.jsx';
import UserForm from '../../components/admin/UserForm.jsx';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(6, 'At least 6 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

function ChangePassword() {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });

  const onSubmit = async ({ currentPassword, newPassword }) => {
    try {
      await api.put('/auth/password', { currentPassword, newPassword });
      toast.success('Password changed');
      reset();
    } catch (err) {
      setError(/current/i.test(errorMessage(err)) ? 'currentPassword' : 'newPassword', { message: errorMessage(err) });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Input label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
      <Input label="New password" type="password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
      <Input label="Repeat new password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
      <Button type="submit" variant="outline" loading={isSubmitting}>Change password</Button>
    </form>
  );
}

export default function Profile() {
  const { refreshUser } = useAuth();
  const { data, loading, error, reload, setData } = useApi('/auth/me');

  const saved = (user) => {
    setData(user);
    refreshUser();
    toast.success('Profile saved');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Your profile" subtitle="Keep your contact and practice details current" />
      <div className="space-y-4">
        <Card title="Details">
          {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : <UserForm key={data.id} user={data} self onSaved={saved} />}
        </Card>
        <Card title="Password" className="max-w-md">
          <ChangePassword />
        </Card>
      </div>
    </div>
  );
}
