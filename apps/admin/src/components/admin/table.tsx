import type { ReactNode } from 'react';
import Link from 'next/link';

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            {head.map((label) => (
              <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y align-top [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
      {empty && <p className="p-6 text-center text-sm text-muted-foreground">Nothing here yet.</p>}
    </div>
  );
}

export function Pager({ page, total, size = 25, href }: { page: number; total: number; size?: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <nav aria-label="Pages" className="flex items-center justify-between text-sm text-muted-foreground">
      <span>{total} in total · page {page} of {pages}</span>
      <span className="flex gap-3">
        {page > 1 && <Link className="font-medium text-primary hover:underline" href={href(page - 1)}>Previous</Link>}
        {page < pages && <Link className="font-medium text-primary hover:underline" href={href(page + 1)}>Next</Link>}
      </span>
    </nav>
  );
}

export const pageParam = (value?: string) => Math.max(1, Number.parseInt(value ?? '1', 10) || 1);
