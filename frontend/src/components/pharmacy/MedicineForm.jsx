import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api, { errorMessage } from '../../api/client.js';
import Button from '../ui/Button.jsx';
import { Field, Input } from '../ui/Field.jsx';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(120),
  category: z.string().trim().min(2, 'Category is required').max(60),
  description: z.string().trim().max(1000),
  price: z.coerce.number({ error: 'Enter a price' }).min(0, 'Price cannot be negative').max(100000),
  stock: z.coerce.number({ error: 'Enter a number' }).int('Whole units only').min(0, 'Stock cannot be negative').max(100000),
  expiryDate: z.string().min(1, 'Expiry date is required'),
});

// add when `medicine` is null, edit otherwise; stock is only set here for a new medicine
export default function MedicineForm({ medicine, categories = [], onSaved, onCancel }) {
  const editing = Boolean(medicine);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: medicine?.name ?? '',
      category: medicine?.category ?? '',
      description: medicine?.description ?? '',
      price: medicine?.price ?? '',
      stock: medicine?.stock ?? 0,
      expiryDate: medicine?.expiryDate ?? '',
    },
  });

  const onSubmit = async ({ stock, ...form }) => {
    setServerError('');
    try {
      const body = { ...form, description: form.description || null };
      const res = editing ? await api.put(`/medicines/${medicine.id}`, body) : await api.post('/medicines', { ...body, stock });
      onSaved(res.data);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Input label="Name" placeholder="e.g. Paracetamol 650mg" error={errors.name?.message} {...register('name')} />
      <Input label="Category" list="medicine-categories" placeholder="e.g. Analgesic" error={errors.category?.message} {...register('category')} />
      <datalist id="medicine-categories">
        {categories.map((c) => <option key={c} value={c} />)}
      </datalist>
      <Field label="Description" htmlFor="description" error={errors.description?.message}>
        <textarea
          id="description"
          rows={2}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          {...register('description')}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Price (₹)" type="number" step="0.01" min="0" error={errors.price?.message} {...register('price')} />
        {editing ? (
          <Field label="Stock" hint="Use Restock to add units">
            <p className="flex h-[38px] items-center rounded-lg bg-slate-50 px-3 text-sm text-slate-600">{medicine.stock} units</p>
          </Field>
        ) : (
          <Input label="Opening stock" type="number" min="0" step="1" error={errors.stock?.message} {...register('stock')} />
        )}
        <Input label="Expiry date" type="date" error={errors.expiryDate?.message} {...register('expiryDate')} />
      </div>

      {serverError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>{editing ? 'Save changes' : 'Add medicine'}</Button>
      </div>
    </form>
  );
}
