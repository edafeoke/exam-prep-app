import type { Metadata } from 'next';
import Link from 'next/link';
import type { AdminMockExams } from '@exam-prep/shared-types';
import { badgeClass, moment } from '@/components/admin/format';
import { Table } from '@/components/admin/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Mock exams' };
export const dynamic = 'force-dynamic';

const builtIn = [
  {
    exam: 'Senior WAEC',
    name: 'General Mathematics mock',
    detail:
      'Built into the app; replaced by the published mock below once one is published.',
  },
  {
    exam: 'Junior WAEC',
    name: 'Mathematics mock',
    detail:
      '10 questions, 15 minutes. Built into the app; changes need an app update.',
  },
  {
    exam: 'Common Entrance',
    name: 'Mathematics mock',
    detail:
      '10 questions, 15 minutes. Built into the app; changes need an app update.',
  },
];

export default async function MockExamsPage() {
  const { bank, releases } = await callApi<AdminMockExams>('admin/mock-exams', {
    auth: true,
  });
  const latest = releases[0];
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Mock exams</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          The Senior WAEC mock is made from questions marked “mock” in{' '}
          <Link
            href="/admin/questions"
            className="font-medium text-primary hover:underline"
          >
            Questions
          </Link>
          . Publishing the bank sends it to phones with the practice sets.
          Students get 1½ minutes a question (at least 3 minutes).
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Mock questions in the bank</CardDescription>
            <CardTitle className="font-display text-4xl">
              {bank.mockQuestions}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {bank.reviewed} reviewed
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>On phones now</CardDescription>
            <CardTitle className="font-display text-4xl">
              {latest ? latest.mock : '—'}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {latest && latest.mock === 0
                ? `Version ${latest.version} has no mock questions, so phones use the built-in mock`
                : latest
                  ? `Version ${latest.version}, ${moment(latest.publishedAt)} · ${Math.max(3, Math.ceil(latest.mock * 1.5))} minutes`
                  : 'Nothing published yet'}
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Bank space</CardDescription>
            <CardTitle className="font-display text-4xl">
              {bank.mockQuestions + bank.practiceQuestions}/{bank.limit}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Practice and mock questions together
            </p>
          </CardHeader>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Senior WAEC mock questions</h2>
        <Table
          head={['Question', 'Topic', 'Status']}
          empty={bank.questions.length === 0}
        >
          {bank.questions.map((question) => (
            <tr key={question.id}>
              <td className="max-w-xl">{question.prompt}</td>
              <td>{question.topic}</td>
              <td>
                <span
                  className={badgeClass(
                    question.reviewed ? 'active' : 'pending',
                  )}
                >
                  {question.reviewed ? 'Reviewed' : 'Draft'}
                </span>
              </td>
            </tr>
          ))}
        </Table>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Published versions</h2>
        <Table
          head={[
            'Version',
            'Published',
            'Practice questions',
            'Mock questions',
          ]}
          empty={releases.length === 0}
        >
          {releases.map((release) => (
            <tr key={release.version}>
              <td className="tabular-nums">{release.version}</td>
              <td>{moment(release.publishedAt)}</td>
              <td className="tabular-nums">{release.practice}</td>
              <td className="tabular-nums">{release.mock}</td>
            </tr>
          ))}
        </Table>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Built into the app</CardTitle>
          <CardDescription>
            These ship with the app, so students can take them offline.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {builtIn.map((mock) => (
              <li key={mock.exam} className="py-2">
                <span className="font-medium">{mock.exam}</span> · {mock.name}
                <p className="text-muted-foreground">{mock.detail}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
