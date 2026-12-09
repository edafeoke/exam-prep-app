import type { Metadata } from 'next';
import Link from 'next/link';
import { examNames, type AdminSubject } from '@exam-prep/shared-types';
import {
  RenameForm,
  SubjectCreateForm,
} from '@/components/admin/section-forms';
import { Table } from '@/components/admin/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Subjects' };
export const dynamic = 'force-dynamic';

export default async function SubjectsPage() {
  const subjects = await callApi<AdminSubject[]>('admin/subjects', {
    auth: true,
  });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Subjects</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          The subjects each exam covers on the server. Only Senior WAEC General
          Mathematics has an editable question bank today; Junior WAEC and
          Common Entrance Mathematics are built into the app.
        </p>
      </div>
      <Table
        head={['Subject', 'Exam', 'Topics', 'Questions', 'Published', '']}
        empty={subjects.length === 0}
      >
        {subjects.map((subject) => (
          <tr key={subject.id}>
            <td>
              <Link
                href={`/admin/topics?subject=${subject.id}`}
                className="font-medium text-primary hover:underline"
              >
                {subject.name}
              </Link>
              <div className="font-mono text-xs text-muted-foreground">
                {subject.slug}
              </div>
            </td>
            <td>{examNames[subject.exam]}</td>
            <td className="tabular-nums">{subject.topics}</td>
            <td className="tabular-nums">{subject.questions}</td>
            <td className="tabular-nums">{subject.published}</td>
            <td>
              <RenameForm id={subject.id} name={subject.name} kind="subject" />
            </td>
          </tr>
        ))}
      </Table>
      <Card>
        <CardHeader>
          <CardTitle>Add a subject</CardTitle>
          <CardDescription>
            Its web address is made from the name and doesn’t change if you
            rename it later.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SubjectCreateForm />
        </CardContent>
      </Card>
    </div>
  );
}
