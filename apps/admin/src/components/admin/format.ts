import { formatMoney } from '@/lib/money';

export { formatMoney };

const dateFormat = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const day = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : '—');
export const moment = (iso: string | null) => (iso ? dateTimeFormat.format(new Date(iso)) : '—');

const tones: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800',
  succeeded: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-800',
  refunded: 'bg-slate-200 text-slate-700',
  cancelled: 'bg-slate-200 text-slate-700',
  expired: 'bg-slate-100 text-slate-600',
  grant: 'bg-sky-100 text-sky-800',
  payment: 'bg-violet-100 text-violet-800',
};

export const badgeClass = (value: string) =>
  `inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${tones[value] ?? 'bg-muted text-muted-foreground'}`;
