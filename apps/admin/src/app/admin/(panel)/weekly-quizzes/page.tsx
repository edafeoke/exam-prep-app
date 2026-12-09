import type { Metadata } from 'next';
import { examNames, type AdminWeeklyQuiz } from '@exam-prep/shared-types';
import { badgeClass } from '@/components/admin/format';
import {
  CancelQuizButton,
  WeeklyQuizForm,
} from '@/components/admin/section-forms';
import { Table } from '@/components/admin/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Weekly quizzes' };
export const dynamic = 'force-dynamic';

const lagosTime = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Lagos',
});
const stateTone = {
  upcoming: 'pending',
  live: 'active',
  ended: 'expired',
} as const;

export default async function WeeklyQuizzesPage() {
  const quizzes = await callApi<AdminWeeklyQuiz[]>('admin/weekly-quizzes', {
    auth: true,
  });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Weekly quizzes</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Set when each exam’s weekly quiz opens and closes. Times are Lagos
          time.
        </p>
      </div>
      <Alert>
        <AlertTitle>The app doesn’t read this schedule yet</AlertTitle>
        <AlertDescription>
          The app’s Weekly challenge is still a practice preview with fixed
          questions. The schedule saved here is ready for when it moves to real
          weekly rounds, which needs an app update.
        </AlertDescription>
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>Schedule a quiz</CardTitle>
        </CardHeader>
        <CardContent>
          <WeeklyQuizForm />
        </CardContent>
      </Card>
      <Table
        head={['Exam', 'Opens', 'Closes', 'State', 'Students', '']}
        empty={quizzes.length === 0}
      >
        {quizzes.map((quiz) => (
          <tr key={quiz.id}>
            <td>{examNames[quiz.exam]}</td>
            <td>{lagosTime.format(new Date(quiz.startAt))}</td>
            <td>{lagosTime.format(new Date(quiz.endAt))}</td>
            <td>
              <span className={badgeClass(stateTone[quiz.state])}>
                {quiz.state}
              </span>
            </td>
            <td className="tabular-nums">
              {quiz.attempts} started · {quiz.submitted} finished
            </td>
            <td>
              {quiz.attempts === 0 && quiz.state !== 'ended' && (
                <CancelQuizButton id={quiz.id} />
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
