import type { Metadata } from 'next';
import Link from 'next/link';
import {
  examNames,
  type AdminSubject,
  type AdminTopic,
} from '@exam-prep/shared-types';
import { RenameForm } from '@/components/admin/section-forms';
import { Table } from '@/components/admin/table';
import { callApi } from '@/lib/session';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Topics' };
export const dynamic = 'force-dynamic';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const requested = (await searchParams).subject;
  const subjects = await callApi<AdminSubject[]>('admin/subjects', {
    auth: true,
  });
  const current =
    subjects.find(({ id }) => id === requested) ??
    subjects.find(
      ({ exam, slug }) =>
        exam === 'senior-waec' && slug === 'general-mathematics',
    ) ??
    subjects[0];
  const topics =
    current && uuid.test(current.id)
      ? await callApi<AdminTopic[]>(`admin/topics?subject=${current.id}`, {
          auth: true,
        })
      : [];
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Topics</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Topics group questions into practice sets. New topics appear when you
          add a question with a new topic name in{' '}
          <Link
            href="/admin/questions"
            className="font-medium text-primary hover:underline"
          >
            Questions
          </Link>
          . Renaming moves every question with it; phones see the new name after
          the next publish.
        </p>
      </div>
      {subjects.length > 1 && (
        <nav aria-label="Subjects" className="flex flex-wrap gap-2">
          {subjects.map((subject) => (
            <Link
              key={subject.id}
              href={`/admin/topics?subject=${subject.id}`}
              aria-current={subject.id === current?.id ? 'page' : undefined}
              className={cn(
                'rounded-full border px-3 py-1 text-sm',
                subject.id === current?.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'hover:bg-muted',
              )}
            >
              {examNames[subject.exam]} · {subject.name}
            </Link>
          ))}
        </nav>
      )}
      <Table
        head={['Topic', 'Questions', 'Published', 'Students practising', '']}
        empty={topics.length === 0}
      >
        {topics.map((topic) => (
          <tr key={topic.id}>
            <td className="font-medium">{topic.name}</td>
            <td className="tabular-nums">{topic.questions}</td>
            <td className="tabular-nums">{topic.published}</td>
            <td className="tabular-nums">{topic.students}</td>
            <td>
              <RenameForm id={topic.id} name={topic.name} kind="topic" />
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
