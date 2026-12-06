import type { ReactNode } from 'react';
import { WorkspaceBrand } from '@/components/sidebar';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card p-5 sm:px-10">
        <WorkspaceBrand />
      </header>
      <main className="mx-auto max-w-md px-4 pt-12 sm:pt-24">{children}</main>
    </div>
  );
}
