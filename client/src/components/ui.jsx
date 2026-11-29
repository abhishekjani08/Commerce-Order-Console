import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { errorMessage } from '../lib/api.js';
import { STOCK_LABELS } from '../lib/format.js';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

const BUTTON_VARIANTS = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm',
  secondary: 'bg-white text-stone-800 border border-stone-300 hover:bg-stone-50 shadow-xs',
  danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
  ghost: 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
};
const BUTTON_SIZES = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-9 px-4 text-sm gap-2', icon: 'h-8 w-8 justify-center' };

export function Button({ variant = 'primary', size = 'md', loading, disabled, className, children, ...props }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex items-center rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cx('rounded-lg border border-stone-200 bg-white shadow-xs', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-stone-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-stone-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

const STATUS_STYLES = {
  Placed: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  Packed: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  Shipped: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  Cancelled: 'bg-stone-100 text-stone-600 ring-stone-500/20',
};
const STATUS_DOTS = { Placed: 'bg-sky-500', Packed: 'bg-amber-500', Shipped: 'bg-emerald-500', Cancelled: 'bg-stone-400' };

export function StatusBadge({ status }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATUS_STYLES[status])}>
      <span className={cx('h-1.5 w-1.5 rounded-full', STATUS_DOTS[status])} aria-hidden />
      {status}
    </span>
  );
}

const STOCK_STYLES = {
  in_stock: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  low_stock: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  out_of_stock: 'bg-red-50 text-red-700 ring-red-600/20',
};

export function StockBadge({ status, stock }) {
  return (
    <span className={cx('inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STOCK_STYLES[status])}>
      {STOCK_LABELS[status]}
      {stock !== undefined && status !== 'out_of_stock' && <span className="ml-1 tabular opacity-75">· {stock}</span>}
    </span>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {label}
    </div>
  );
}

export function SkeletonRows({ rows = 5, cols = 5 }) {
  return (
    <div className="divide-y divide-stone-100" aria-hidden>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-4 px-5 py-4">
          {Array.from({ length: cols }, (_, c) => (
            <div key={c} className="h-3.5 flex-1 animate-pulse rounded bg-stone-100" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
      )}
      <p className="text-sm font-medium text-stone-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-stone-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center" role="alert">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </div>
      <p className="text-sm font-medium text-stone-900">Couldn’t load data</p>
      <p className="mt-1 max-w-sm text-sm text-stone-500">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => onRetry()}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'lg' }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  const width = size === 'sm' ? 'max-w-md' : 'max-w-4xl';
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-stone-900/40" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx('relative flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-xl outline-none sm:rounded-xl', width)}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 id={titleId} className="text-base font-semibold text-stone-900">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close dialog">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="overflow-y-auto">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Go back', variant = 'danger', loading, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="px-5 py-4 text-sm text-stone-600">{message}</div>
    </Modal>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total === 0) return null;
  const from = (meta.page - 1) * meta.limit + 1;
  const to = Math.min(meta.page * meta.limit, meta.total);
  return (
    <nav className="flex items-center justify-between gap-3 border-t border-stone-200 px-5 py-3" aria-label="Pagination">
      <p className="text-xs text-stone-500 tabular">
        Showing <span className="font-medium text-stone-700">{from}–{to}</span> of{' '}
        <span className="font-medium text-stone-700">{meta.total}</span>
      </p>
      <div className="flex items-center gap-1">
        <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous</span>
        </Button>
        <span className="px-2 text-xs text-stone-500 tabular">
          {meta.page} / {meta.totalPages}
        </span>
        <Button variant="secondary" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)} aria-label="Next page">
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}

export function QuantityStepper({ value, min = 1, max, onChange, label, size = 'md' }) {
  const h = size === 'sm' ? 'h-8' : 'h-9';
  const set = (v) => {
    const n = Number.parseInt(v, 10);
    if (Number.isNaN(n)) return;
    onChange(Math.max(min, max !== undefined ? Math.min(max, n) : n));
  };
  return (
    <div className={cx('inline-flex items-center rounded-md border border-stone-300 bg-white', h)}>
      <button type="button" className="h-full w-8 text-stone-600 hover:bg-stone-50 disabled:opacity-40" onClick={() => set(value - 1)} disabled={value <= min} aria-label={`Decrease ${label}`}>
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-label={label}
        className="h-full w-11 border-x border-stone-300 text-center text-sm tabular outline-none [appearance:textfield] focus:bg-brand-50 [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" className="h-full w-8 text-stone-600 hover:bg-stone-50 disabled:opacity-40" onClick={() => set(value + 1)} disabled={max !== undefined && value >= max} aria-label={`Increase ${label}`}>
        +
      </button>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, label, icon: Icon }) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{label}</span>
      {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />}
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border border-stone-300 bg-white pl-9 pr-3 text-sm placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
      />
    </label>
  );
}

export function SegmentedFilter({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-md border border-stone-200 bg-stone-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors',
            value === o.value ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-stone-400 tabular">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Th = ({ className, children }) => (
  <th scope="col" className={cx('whitespace-nowrap px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-stone-500', className)}>
    {children}
  </th>
);
export const Td = ({ className, children, ...props }) => (
  <td className={cx('px-5 py-3 text-sm', className)} {...props}>{children}</td>
);
