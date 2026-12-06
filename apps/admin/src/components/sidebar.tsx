'use client';

import { BookOpenIcon, CaretDownIcon } from '@phosphor-icons/react/dist/ssr';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navigation } from '@/lib/navigation';
import { cn } from '@/lib/utils';

function WorkspaceLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="flex flex-col gap-5">
      {navigation.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1 text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground">
            {group.label}
          </p>
          {group.pages.map(({ slug, title, icon: Icon }) => {
            const href = slug ? `/admin/${slug}` : '/admin';
            const current = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                onClick={(event) =>
                  event.currentTarget
                    .closest('details')
                    ?.removeAttribute('open')
                }
                className={cn(
                  'flex min-h-9 items-center gap-2 rounded-md px-2 text-xs focus-visible:outline-2 focus-visible:outline-primary',
                  current
                    ? 'bg-accent font-semibold text-primary'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {title}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function WorkspaceBrand() {
  return (
    <Link
      href="/admin"
      className="inline-flex items-center gap-2 text-lg font-bold leading-tight text-primary"
    >
      <BookOpenIcon className="size-5" aria-hidden />
      <span className="font-display">Exam Noble Admin</span>
    </Link>
  );
}

export function Sidebar() {
  return (
    <aside className="border-b border-border bg-card px-4 py-3 md:min-h-screen md:border-r md:border-b-0 md:px-4 md:py-6">
      <div className="hidden flex-col gap-8 md:flex">
        <WorkspaceBrand />
        <WorkspaceLinks />
      </div>
      <details className="md:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-primary">
          Exam Noble Admin
          <CaretDownIcon className="size-4" aria-hidden />
        </summary>
        <div className="mt-4 max-h-[65vh] overflow-y-auto">
          <WorkspaceLinks />
        </div>
      </details>
    </aside>
  );
}
