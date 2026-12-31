import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { BATCH_STATUS, ENT_TYPES, SHIP_STATUS, img } from '../services/format';

export const cn = (...a) => twMerge(clsx(a));

const variants = {
  default: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm',
  outline: 'border border-stone-300 bg-white text-slate-700 hover:bg-stone-50',
  secondary: 'bg-stone-100 text-slate-800 hover:bg-stone-200',
  ghost: 'text-slate-600 hover:bg-stone-100',
  destructive: 'bg-red-700 text-white hover:bg-red-800 shadow-sm',
  danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
};
const sizes = { sm: 'h-8 px-3 text-xs', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base', icon: 'h-9 w-9' };

export function Button({ variant = 'default', size = 'md', loading, className, children, disabled, ...p }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cn('inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium tracking-wide transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50', variants[variant], sizes[size], className)}
      {...p}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

const fieldCls = 'w-full rounded-md border border-stone-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15 disabled:bg-stone-100';
export const Input = ({ className, ...p }) => <input className={cn(fieldCls, 'h-10', className)} {...p} />;
export const Textarea = ({ className, ...p }) => <textarea rows={3} className={cn(fieldCls, 'py-2', className)} {...p} />;
export const Select = ({ className, children, ...p }) => <select className={cn(fieldCls, 'h-10', className)} {...p}>{children}</select>;

export function Field({ label, hint, required, children, className }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-sm font-medium text-slate-700">{label}{required && <span className="text-red-500"> *</span>}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Card({ className, children, ...p }) {
  return <div className={cn('rounded-lg border border-stone-200 bg-white shadow-card', className)} {...p}>{children}</div>;
}
export function CardHeader({ title, desc, action, icon: Icon }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="flex items-start gap-3">
        {Icon && <span className="rounded-md border border-brand-100 bg-brand-50 p-2 text-brand-800"><Icon className="h-5 w-5" /></span>}
        <div>
          <h2 className="font-semibold tracking-tight text-slate-900">{title}</h2>
          {desc && <p className="mt-0.5 text-sm text-slate-500">{desc}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export const Badge = ({ className, children }) => (
  <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', className)}>{children}</span>
);
export const TypeBadge = ({ type }) => <Badge className={ENT_TYPES[type]?.bg}>{ENT_TYPES[type]?.label || type}</Badge>;
export const StatusBadge = ({ status }) => <Badge className={BATCH_STATUS[status]?.cls}>{BATCH_STATUS[status]?.label || status}</Badge>;
export const ShipBadge = ({ status }) => <Badge className={SHIP_STATUS[status]?.cls}>{SHIP_STATUS[status]?.label || status}</Badge>;

export function PageHeader({ title, desc, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.7rem]">{title}</h1>
        {desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ icon: Icon, label, value, tone = 'bg-brand-50 text-brand-700' }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className={cn('rounded-md p-3', tone)}><Icon className="h-6 w-6" /></span>
      <div>
        <div className="text-2xl font-semibold text-ink">{value}</div>
        <div className="text-sm text-slate-500">{label}</div>
      </div>
    </Card>
  );
}

export const Loading = ({ text = 'Đang tải dữ liệu...' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />{text}</div>
);

export function Empty({ icon: Icon = Info, title, desc, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400"><Icon className="h-6 w-6" /></span>
      <p className="font-medium text-slate-700">{title}</p>
      {desc && <p className="mt-1 max-w-md text-sm text-slate-500">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Alert({ tone = 'info', title, children, className }) {
  const t = {
    info: ['border-sky-200 bg-sky-50 text-sky-900', Info],
    warning: ['border-amber-200 bg-amber-50 text-amber-900', AlertTriangle],
    danger: ['border-red-200 bg-red-50 text-red-900', XCircle],
    success: ['border-emerald-200 bg-emerald-50 text-emerald-900', CheckCircle2],
  }[tone];
  const Icon = t[1];
  return (
    <div className={cn('flex gap-3 rounded-md border px-4 py-3 text-sm', t[0], className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{title && <div className="font-semibold">{title}</div>}{children}</div>
    </div>
  );
}

export function Table({ head, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-stone-50 text-[11px] uppercase tracking-[0.08em] text-slate-500">
          <tr>{head.map((h, i) => <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ className, ...p }) => <td className={cn('px-4 py-3 align-middle', className)} {...p} />;

export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cn('flex max-h-[92vh] w-full flex-col rounded-lg bg-white shadow-2xl', wide ? 'max-w-4xl' : 'max-w-lg')}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} aria-label="Đóng" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-md bg-stone-100 p-1">
      {tabs.map((t) => (
        <button key={t.value} onClick={() => onChange(t.value)}
          className={cn('rounded px-3 py-1.5 text-sm font-medium transition', value === t.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const Thumb = ({ src, className }) => (
  <img src={img(src)} alt="" className={cn('h-11 w-11 shrink-0 rounded-md border border-stone-200 object-cover', className)} />
);

const ToastContext = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((message, tone = 'success') => {
    const id = Math.random();
    setItems((l) => [...l, { id, message, tone }]);
    setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="no-print fixed right-4 top-4 z-[100] flex w-80 max-w-[90vw] flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} role="status" className={cn('flex items-start gap-2 rounded-xl px-4 py-3 text-sm text-white shadow-lg', t.tone === 'error' ? 'bg-red-600' : 'bg-slate-900')}>
            {t.tone === 'error' ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
