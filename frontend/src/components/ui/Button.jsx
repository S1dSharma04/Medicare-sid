import { Link } from 'react-router';
import Spinner from './Spinner.jsx';

const variants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-600/50',
  outline: 'border border-slate-300 bg-white text-ink hover:bg-slate-50 disabled:text-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/50',
  ghost: 'text-slate-600 hover:bg-slate-100 disabled:text-slate-300',
  subtleDanger: 'text-red-600 hover:bg-red-50 disabled:text-red-300',
};

const sizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
};

const base = 'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed';

export default function Button({ variant = 'primary', size = 'md', loading = false, className = '', children, disabled, ...props }) {
  return (
    <button disabled={disabled || loading} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {loading && <Spinner size="sm" className="text-current" />}
      {children}
    </button>
  );
}

// a router link that looks like a button (a <button> inside an <a> is invalid HTML)
export function ButtonLink({ variant = 'primary', size = 'md', className = '', ...props }) {
  return <Link className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}
