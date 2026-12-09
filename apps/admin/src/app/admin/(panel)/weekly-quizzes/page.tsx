import type { Metadata } from 'next';
import { examNames, type AdminWeeklyQuiz } from '@exam-prep/shared-types';
import {
  weeklyQuizQuestionLimits,
  type QuestionBank,
} from '@exam-prep/validation';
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
  const [quizzes, bank] = await Promise.all([
    callApi<AdminWeeklyQuiz[]>('admin/weekly-quizzes', { auth: true }),
    callApi<QuestionBank>('admin/questions', { auth: true }),
  ]);
  const choices = bank.questions
    .filter((question) => question.reviewed)
    .map(({ id, topic, prompt }) => ({ id, topic, prompt }));
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Weekly quizzes</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Choose the questions and when each weekly quiz opens and closes. Times
          are Lagos time.
        </p>
      </div>
      <Alert>
        <AlertTitle>Students need the latest app</AlertTitle>
        <AlertDescription>
          Students take the quiz from Weekly challenge in the app, from the
          build that includes weekly quizzes. Each student gets the time limit
          you set from when they start, cut short if the quiz closes first.
          Their correct answers count as leaderboard points.
        </AlertDescription>
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>Schedule a quiz</CardTitle>
        </CardHeader>
        <CardContent>
          <WeeklyQuizForm
            questions={choices}
            limits={weeklyQuizQuestionLimits}
          />
        </CardContent>
      </Card>
      <Table
        head={['Exam', 'Opens', 'Closes', 'Quiz', 'State', 'Students', '']}
        empty={quizzes.length === 0}
      >
        {quizzes.map((quiz) => (
          <tr key={quiz.id}>
            <td>{examNames[quiz.exam]}</td>
            <td>{lagosTime.format(new Date(quiz.startAt))}</td>
            <td>{lagosTime.format(new Date(quiz.endAt))}</td>
            <td className="tabular-nums">
              {quiz.questionCount
                ? `${quiz.questionCount} questions · ${quiz.durationMinutes} min`
                : 'No questions'}
            </td>
            <td>
              <span className={badgeClass(stateTone[quiz.state])}>
                {quiz.state}
              </span>
            </td>
            <td className="tabular-nums">
              {quiz.attempts} started · {quiz.submitted} finished
              {quiz.topScore !== null &&
                ` · best ${quiz.topScore}/${quiz.questionCount}`}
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
