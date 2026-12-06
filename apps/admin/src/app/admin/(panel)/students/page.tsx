import type { Metadata } from 'next';
import Link from 'next/link';
import { examNames, type AdminPage, type AdminStudentSummary } from '@exam-prep/shared-types';
import { badgeClass, day } from '@/components/admin/format';
import { Pager, Table, pageParam } from '@/components/admin/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Students' };
export const dynamic = 'force-dynamic';

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? '').slice(0, 80);
  const page = pageParam(params.page);
  const data = await callApi<AdminPage<AdminStudentSummary>>(
    `admin/students?${new URLSearchParams({ q, page: String(page) })}`,
    { auth: true },
  );
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl sm:text-5xl">Students</h1>
      <form className="flex max-w-xl gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="Name, email or student code" aria-label="Search students" />
        <Button type="submit" variant="outline">Search</Button>
      </form>
      <Table head={['Student', 'Exam', 'Code', 'Premium until', 'Joined']} empty={data.items.length === 0}>
        {data.items.map((student) => (
          <tr key={student.id} className="hover:bg-muted/30">
            <td>
              <Link href={`/admin/students/${student.id}`} className="font-medium text-primary hover:underline">
                {student.name}
              </Link>
              <div className="text-xs text-muted-foreground">
                {student.deleted ? 'Deleted account' : (student.email ?? 'No email')}
              </div>
            </td>
            <td>{student.exam ? examNames[student.exam] : '—'}</td>
            <td className="font-mono text-xs">{student.studentCode ?? '—'}</td>
            <td>{student.premiumUntil ? <span className={badgeClass('active')}>{day(student.premiumUntil)}</span> : <span className="text-muted-foreground">Free</span>}</td>
            <td>{day(student.createdAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={data.total} href={(next) => `/admin/students?${new URLSearchParams({ q, page: String(next) })}`} />
    </div>
  );
}
