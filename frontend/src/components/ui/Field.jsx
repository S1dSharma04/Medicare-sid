const inputBase =
  'block w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
          {label}
        </label>
      )}
      {children}
      {error ? <p className="text-xs text-red-600">{error}</p> : hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Input({ label, error, hint, id, className = '', ...props }) {
  const inputId = id || props.name;
  return (
    <Field label={label} error={error} hint={hint} htmlFor={inputId}>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`${inputBase} ${error ? 'border-red-400' : 'border-slate-300'} ${className}`}
        {...props}
      />
    </Field>
  );
}

export function Select({ label, error, id, className = '', children, ...props }) {
  const inputId = id || props.name;
  return (
    <Field label={label} error={error} htmlFor={inputId}>
      <select id={inputId} className={`${inputBase} ${error ? 'border-red-400' : 'border-slate-300'} ${className}`} {...props}>
        {children}
      </select>
    </Field>
  );
}
