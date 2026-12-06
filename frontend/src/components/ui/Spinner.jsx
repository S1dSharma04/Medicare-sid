export default function Spinner({ size = 'md', className = 'text-brand-600' }) {
  const dims = size === 'sm' ? 'h-4 w-4 border-2' : 'h-8 w-8 border-[3px]';
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-current border-r-transparent ${dims} ${className}`}
    />
  );
}
