import type { Metadata } from 'next';
import Link from 'next/link';
import type { AdminMockExams } from '@exam-prep/shared-types';
import { ImportForm } from '@/components/admin/section-forms';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Bulk question imports' };
export const dynamic = 'force-dynamic';

export default async function ImportsPage() {
  const { bank } = await callApi<AdminMockExams>('admin/mock-exams', {
    auth: true,
  });
  const used = bank.mockQuestions + bank.practiceQuestions;
  const room = Math.max(0, bank.limit - used);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">
          Bulk question imports
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Add many Senior WAEC Mathematics questions at once from a spreadsheet.
          They arrive as drafts: review each one in{' '}
          <Link
            href="/admin/questions"
            className="font-medium text-primary hover:underline"
          >
            Questions
          </Link>
          , then publish so phones download them.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Upload a CSV file</CardTitle>
          <CardDescription>
            The bank has {used} of {bank.limit} questions, so there’s room for{' '}
            {room} more.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {room === 0 ? (
            <p className="text-sm text-muted-foreground">
              The bank is full. Remove or replace questions before importing.
            </p>
          ) : (
            <ImportForm room={room} />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>How to fill in the template</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              <b>type</b>: “practice” for a practice set, “mock” for the mock
              exam.
            </li>
            <li>
              <b>topic</b>: practice questions with the same topic make one set,
              e.g. “Algebra”.
            </li>
            <li>
              <b>question</b> and <b>option_a</b> to <b>option_d</b>: four
              different answers.
            </li>
            <li>
              <b>answer</b>: the letter of the right option, A to D.
            </li>
            <li>
              <b>step_1</b> to <b>step_6</b>: the worked solution, one line per
              step, at least two.
            </li>
            <li>
              Questions already in the bank, or repeated in the file, are
              refused.
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
