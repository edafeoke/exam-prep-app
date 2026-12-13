'use client';

import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { cn } from '@/lib/utils';

const buttonTones = {
  primary: 'noble-button-primary',
  quiet: 'noble-button-quiet',
  danger: 'noble-button-danger',
};

export function Field({
  label,
  error,
  hint,
  className,
  inputClassName,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  inputClassName?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const password = input.type === 'password';
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-noble-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          {...input}
          type={password && shown ? 'text' : input.type}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cn(
            'h-12 w-full rounded-xl border bg-noble-paper px-4 text-base text-noble-ink outline-none transition-[border-color,box-shadow] placeholder:text-noble-muted/60 focus:border-noble focus:ring-4 focus:ring-noble/15',
            password && 'pr-20',
            error ? 'border-[#A3361F]' : 'border-noble-line',
            inputClassName,
          )}
        />
        {password && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-noble hover:bg-noble-pale"
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={cn('text-sm', error ? 'text-[#A3361F]' : 'text-noble-muted')}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({
  children,
  pending: pendingLabel,
  className,
  tone = 'primary',
}: {
  children: ReactNode;
  pending: string;
  className?: string;
  tone?: 'primary' | 'quiet' | 'danger';
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cn(
        buttonTones[tone],
        'h-12 w-full text-base disabled:cursor-wait disabled:opacity-70',
        className,
      )}
    >
      {pending && (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
      )}
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormAlert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success' | 'info';
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-xl border px-4 py-3 text-[0.95rem] leading-relaxed',
        tone === 'error' && 'border-[#EBC3B8] bg-[#FBE9E4] text-[#7D2A17]',
        tone === 'success' && 'border-noble/25 bg-noble-pale text-noble-deep',
        tone === 'info' && 'border-[#EEDB9E] bg-[#FFF6DD] text-[#6B4A12]',
      )}
    >
      {children}
    </div>
  );
}
