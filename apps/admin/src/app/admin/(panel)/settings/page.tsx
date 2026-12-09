import type { Metadata } from 'next';
import Link from 'next/link';
import type { AdminSettingCheck, AdminSettings } from '@exam-prep/shared-types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { callApi } from '@/lib/session';
import { site } from '@/lib/site';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

const tone = {
  ok: { label: 'Ready', className: 'bg-emerald-100 text-emerald-800' },
  warning: { label: 'Check', className: 'bg-amber-100 text-amber-800' },
  missing: { label: 'Not set', className: 'bg-red-100 text-red-800' },
} as const;

function Check({ check }: { check: AdminSettingCheck }) {
  const { label, className } = tone[check.state];
  return (
    <li className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:gap-4">
      <span
        className={`inline-flex w-20 shrink-0 justify-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
      >
        {label}
      </span>
      <div>
        <p className="font-medium">{check.label}</p>
        <p className="text-sm text-muted-foreground">{check.detail}</p>
      </div>
    </li>
  );
}

export default async function SettingsPage() {
  const settings = await callApi<AdminSettings>('admin/settings', {
    auth: true,
  });
  const env = (name: string) => Boolean(process.env[name]?.trim());
  const website: AdminSettingCheck[] = [
    {
      key: 'legal-name',
      label: 'Company legal name',
      state: env('COMPANY_LEGAL_NAME') ? 'ok' : 'warning',
      detail: `Shown in the terms, privacy policy and receipts: “${site.legalName}”.${env('COMPANY_LEGAL_NAME') ? '' : ' Set COMPANY_LEGAL_NAME on the website.'}`,
    },
    {
      key: 'support',
      label: 'Support contact',
      state: env('SUPPORT_EMAIL') ? 'ok' : 'warning',
      detail: `Students are told to write to ${site.supportEmail}.${env('SUPPORT_EMAIL') ? '' : ' Set SUPPORT_EMAIL (and SUPPORT_PHONE) on the website.'}`,
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Settings</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          What’s set up and what still needs doing before launch. Keys and
          passwords live in the Vercel project settings, never here, so this
          page only shows whether each one is set.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Server</CardTitle>
          <CardDescription>
            Exam Noble API · {settings.environment}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {settings.checks.map((check) => (
              <Check key={check.key} check={check} />
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Website</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {website.map((check) => (
              <Check key={check.key} check={check} />
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Backup codes, other administrators and ownership are in{' '}
          <Link
            href="/admin/team"
            className="font-medium text-primary hover:underline"
          >
            Admins and security
          </Link>
          .
        </CardContent>
      </Card>
    </div>
  );
}
