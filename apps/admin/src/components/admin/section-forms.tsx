'use client';

import { examNames, examSlugs } from '@exam-prep/shared-types';
import type { QuestionDraft } from '@exam-prep/validation';
import {
  type FormEvent,
  startTransition,
  useActionState,
  useState,
} from 'react';
import {
  type AdminFormState,
  type ImportState,
  cancelWeeklyQuiz,
  closeChallenge,
  createSubject,
  importQuestions,
  renameSubject,
  renameTopic,
  resetNickname,
  scheduleWeeklyQuiz,
  sendAnnouncement,
} from '@/app/admin/(panel)/actions';
import { Result, Submit } from '@/components/admin/billing-forms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  type CsvProblem,
  csvTemplate,
  readQuestionCsv,
} from '@/lib/question-csv';

const selectClass =
  'h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none';

function ExamSelect({
  id,
  name = 'exam',
  withAll,
}: {
  id: string;
  name?: string;
  withAll?: boolean;
}) {
  return (
    <select
      id={id}
      name={name}
      className={selectClass}
      defaultValue={withAll ? 'all' : 'senior-waec'}
    >
      {withAll && <option value="all">All students</option>}
      {examSlugs.map((slug) => (
        <option key={slug} value={slug}>
          {withAll ? `${examNames[slug]} students` : examNames[slug]}
        </option>
      ))}
      {withAll && <option value="student">One student (by id)</option>}
    </select>
  );
}

/**
 * Submits without React's automatic form reset, which would quietly put
 * selects back to their first option after a refused submit. Fields are
 * cleared by the caller only when the action succeeds.
 */
function useKeptForm(
  action: (state: AdminFormState, data: FormData) => Promise<AdminFormState>,
) {
  const [state, dispatch, pending] = useActionState(action, {});
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  };
  return { state, onSubmit, pending };
}

function SubmitButton({
  pending,
  label,
  busy,
  disabled = false,
}: {
  pending: boolean;
  label: string;
  busy: string;
  disabled?: boolean;
}) {
  return (
    <Button type="submit" disabled={pending || disabled}>
      {pending ? busy : label}
    </Button>
  );
}

/** Inline rename for a subject or topic. */
export function RenameForm({
  id,
  name,
  kind,
}: {
  id: string;
  name: string;
  kind: 'subject' | 'topic';
}) {
  const [state, action] = useActionState<AdminFormState, FormData>(
    kind === 'subject' ? renameSubject : renameTopic,
    {},
  );
  return (
    <details>
      <summary className="cursor-pointer list-none text-sm font-medium text-primary underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        Rename
      </summary>
      <form
        action={action}
        className="mt-2 flex w-72 flex-col gap-2 rounded-md border bg-card p-3 shadow-sm"
      >
        <input type="hidden" name="id" value={id} />
        <Label htmlFor={`rename-${id}`}>New name</Label>
        <Input
          id={`rename-${id}`}
          name="name"
          defaultValue={name}
          minLength={2}
          maxLength={80}
          required
        />
        <Submit pending="Saving…">Save name</Submit>
        <Result state={state} />
      </form>
    </details>
  );
}

export function SubjectCreateForm() {
  const [name, setName] = useState('');
  const { state, onSubmit, pending } = useKeptForm(async (previous, data) => {
    const next = await createSubject(previous, data);
    if (next.done) setName('');
    return next;
  });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="subject-exam">Exam</Label>
          <ExamSelect id="subject-exam" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="subject-name">Subject name</Label>
          <Input
            id="subject-name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={80}
            placeholder="e.g. English Language"
            required
          />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <SubmitButton pending={pending} busy="Adding…" label="Add subject" />
        <Result state={state} />
      </div>
    </form>
  );
}

/** A small "why" form for an action that is logged. */
export function ReasonButton({
  id,
  label,
  confirm,
  note,
  kind,
}: {
  id: string;
  label: string;
  confirm: string;
  note: string;
  kind: 'close-challenge' | 'reset-nickname';
}) {
  const [state, action] = useActionState<AdminFormState, FormData>(
    kind === 'close-challenge' ? closeChallenge : resetNickname,
    {},
  );
  if (state.done) return <Result state={state} />;
  return (
    <details>
      <summary className="cursor-pointer list-none text-sm font-medium text-destructive underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <form
        action={action}
        className="mt-2 flex w-72 flex-col gap-2 rounded-md border bg-card p-3 shadow-sm"
      >
        <input type="hidden" name="id" value={id} />
        <Label htmlFor={`${kind}-${id}`}>Reason</Label>
        <Input
          id={`${kind}-${id}`}
          name="reason"
          minLength={3}
          maxLength={200}
          required
        />
        <p className="text-xs text-muted-foreground">{note}</p>
        <Submit pending="Saving…" variant="destructive">
          {confirm}
        </Submit>
        <Result state={state} />
      </form>
    </details>
  );
}

export interface QuizQuestionChoice {
  id: string;
  topic: string;
  prompt: string;
}

const emptyQuiz = { start: '', end: '', minutes: '20' };

/** Shuffled pick of `count` ids, for a quick quiz. */
function randomPick(ids: readonly string[], count: number) {
  const pool = [...ids];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap]!, pool[index]!];
  }
  return pool.slice(0, count);
}

export function WeeklyQuizForm({
  questions,
  limits,
}: {
  questions: readonly QuizQuestionChoice[];
  limits: { min: number; max: number };
}) {
  const [fields, setFields] = useState(emptyQuiz);
  const [chosen, setChosen] = useState<string[]>([]);
  const { state, onSubmit, pending } = useKeptForm(async (previous, data) => {
    const next = await scheduleWeeklyQuiz(previous, data);
    if (next.done) {
      setFields(emptyQuiz);
      setChosen([]);
    }
    return next;
  });
  const field =
    (name: keyof typeof emptyQuiz) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setFields((current) => ({ ...current, [name]: value }));
    };
  const toggle = (id: string) =>
    setChosen((current) =>
      current.includes(id)
        ? current.filter((other) => other !== id)
        : [...current, id],
    );
  const quickCount = Math.min(10, questions.length);
  const tooFew = chosen.length < limits.min;
  const tooMany = chosen.length > limits.max;

  if (questions.length < limits.min)
    return (
      <p className="text-sm text-muted-foreground">
        A quiz needs at least {limits.min} reviewed questions in the Senior WAEC
        question bank. There {questions.length === 1 ? 'is' : 'are'}{' '}
        {questions.length} so far.
      </p>
    );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="exam" value="senior-waec" />
      {chosen.map((id) => (
        <input key={id} type="hidden" name="question" value={id} />
      ))}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="quiz-start">Opens (Lagos time)</Label>
          <Input
            id="quiz-start"
            name="start"
            type="datetime-local"
            value={fields.start}
            onChange={field('start')}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="quiz-end">Closes (Lagos time)</Label>
          <Input
            id="quiz-end"
            name="end"
            type="datetime-local"
            value={fields.end}
            onChange={field('end')}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="quiz-minutes">Time per student (minutes)</Label>
          <Input
            id="quiz-minutes"
            name="minutes"
            type="number"
            min={5}
            max={60}
            value={fields.minutes}
            onChange={field('minutes')}
            required
          />
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className="text-sm font-medium">
            Questions · Senior WAEC General Mathematics
          </legend>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setChosen(
                  randomPick(
                    questions.map((question) => question.id),
                    quickCount,
                  ),
                )
              }
            >
              Pick {quickCount} at random
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={chosen.length === 0}
              onClick={() => setChosen([])}
            >
              Clear
            </Button>
          </div>
        </div>
        <p
          aria-live="polite"
          className={
            tooMany
              ? 'text-sm text-destructive'
              : 'text-sm text-muted-foreground'
          }
        >
          {chosen.length} chosen · choose {limits.min}–{limits.max}. Students
          see them in the order you tick them.
        </p>
        <ul className="max-h-80 divide-y overflow-y-auto rounded-md border">
          {questions.map((question) => {
            const position = chosen.indexOf(question.id);
            return (
              <li key={question.id}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={position >= 0}
                    onChange={() => toggle(question.id)}
                  />
                  <span className="flex-1">
                    <span className="block">{question.prompt}</span>
                    <span className="text-xs text-muted-foreground">
                      {question.topic}
                    </span>
                  </span>
                  {position >= 0 && (
                    <span className="text-xs tabular-nums text-muted-foreground">
                      #{position + 1}
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="flex items-center gap-4">
        <SubmitButton
          pending={pending}
          disabled={tooFew || tooMany}
          busy="Scheduling…"
          label="Schedule quiz"
        />
        <Result state={state} />
      </div>
      <p className="text-xs text-muted-foreground">
        Open between one hour and 14 days. Quizzes can’t overlap. Questions are
        copied when you schedule, so later edits in the bank don’t change this
        quiz. Only Senior WAEC has questions in the bank so far.
      </p>
    </form>
  );
}

export function CancelQuizButton({ id }: { id: string }) {
  const [state, action] = useActionState<AdminFormState, FormData>(
    cancelWeeklyQuiz,
    {},
  );
  if (state.done) return <Result state={state} />;
  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="text-left text-sm font-medium text-destructive underline-offset-4 hover:underline"
      >
        Cancel
      </button>
      <Result state={state} />
    </form>
  );
}

const emptyMessage = { studentId: '', title: '', body: '', confirm: false };

export function AnnouncementForm() {
  const [audience, setAudience] = useState('all');
  const [draft, setDraft] = useState(emptyMessage);
  const { state, onSubmit, pending } = useKeptForm(async (previous, data) => {
    const next = await sendAnnouncement(previous, data);
    if (next.done) {
      setDraft(emptyMessage);
      setAudience('all');
    }
    return next;
  });
  const edit =
    (key: keyof typeof emptyMessage) =>
    (event: { target: { value: string; checked?: boolean } }) => {
      const value =
        key === 'confirm' ? Boolean(event.target.checked) : event.target.value;
      setDraft((current) => ({ ...current, [key]: value }));
    };
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[16rem_1fr]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="announce-audience">Send to</Label>
          <select
            id="announce-audience"
            name="audience"
            className={selectClass}
            value={audience}
            onChange={(event) => setAudience(event.target.value)}
          >
            <option value="all">All students</option>
            {examSlugs.map((slug) => (
              <option key={slug} value={slug}>
                {examNames[slug]} students
              </option>
            ))}
            <option value="student">One student</option>
          </select>
        </div>
        {audience === 'student' ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="announce-student">Student id</Label>
            <Input
              id="announce-student"
              name="studentId"
              value={draft.studentId}
              onChange={edit('studentId')}
              placeholder="From the address of the student’s page"
              required
            />
          </div>
        ) : (
          <div />
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="announce-title">Title</Label>
        <Input
          id="announce-title"
          name="title"
          value={draft.title}
          onChange={edit('title')}
          minLength={3}
          maxLength={80}
          placeholder="e.g. New algebra questions"
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="announce-body">Message</Label>
        <Textarea
          id="announce-body"
          name="body"
          value={draft.body}
          onChange={edit('body')}
          minLength={3}
          maxLength={600}
          rows={4}
          required
        />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="confirm"
          checked={draft.confirm}
          onChange={edit('confirm')}
          className="mt-0.5 size-4 accent-primary"
        />
        I’ve checked the message and who it goes to. It can’t be taken back once
        sent.
      </label>
      <div className="flex items-center gap-4">
        <SubmitButton pending={pending} busy="Sending…" label="Send message" />
        <Result state={state} />
      </div>
    </form>
  );
}

export function ImportForm({ room }: { room: number }) {
  const [state, action] = useActionState<ImportState, FormData>(
    importQuestions,
    {},
  );
  const [file, setFile] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [problems, setProblems] = useState<CsvProblem[]>([]);

  async function read(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > 500_000) {
      setFile(selected.name);
      setQuestions([]);
      setProblems([
        { row: 1, message: 'This file is too big. Keep it under 500 KB.' },
      ]);
      return;
    }
    const result = readQuestionCsv(await selected.text());
    setFile(selected.name);
    setQuestions(result.questions);
    setProblems(result.problems);
  }

  const tooMany = questions.length > room;
  const ready =
    questions.length > 0 && problems.length === 0 && !tooMany && !state.done;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <a
          className="text-sm font-medium text-primary hover:underline"
          download="exam-noble-questions.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(csvTemplate)}`}
        >
          Download the template
        </a>
        <span className="text-sm text-muted-foreground">
          Fill it in with Excel or Google Sheets, then save as CSV.
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="import-file">CSV file</Label>
        <Input
          id="import-file"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => void read(event.target.files?.[0])}
        />
      </div>
      {file && (
        <div
          role="status"
          className="rounded-md border bg-muted/30 p-4 text-sm"
        >
          <p className="font-medium">
            {file}: {questions.length} question
            {questions.length === 1 ? '' : 's'} ready
            {problems.length > 0 &&
              `, ${problems.length} row${problems.length === 1 ? '' : 's'} to fix`}
          </p>
          {tooMany && (
            <p className="mt-2 text-destructive">
              The bank has room for {room} more. Split the file or remove some
              rows.
            </p>
          )}
          {problems.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-destructive">
              {problems.slice(0, 20).map((problem) => (
                <li key={`${problem.row}-${problem.message}`}>
                  Row {problem.row}: {problem.message}
                </li>
              ))}
              {problems.length > 20 && (
                <li>…and {problems.length - 20} more.</li>
              )}
            </ul>
          )}
          {questions.length > 0 && (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-muted-foreground">
              {questions.slice(0, 10).map((question, index) => (
                <li key={index}>
                  <span className="text-foreground">{question.prompt}</span> ·{' '}
                  {question.topic} ·{' '}
                  {question.kind === 'MOCK' ? 'mock' : 'practice'} · answer{' '}
                  {'ABCD'[question.answerIndex]}
                </li>
              ))}
              {questions.length > 10 && (
                <li className="list-none">
                  …and {questions.length - 10} more.
                </li>
              )}
            </ol>
          )}
        </div>
      )}
      <form action={action} className="flex items-center gap-4">
        <input
          type="hidden"
          name="questions"
          value={JSON.stringify(questions)}
        />
        {ready && (
          <Submit pending="Importing…">{`Import ${questions.length} question${questions.length === 1 ? '' : 's'}`}</Submit>
        )}
        <Result state={state} />
      </form>
      {problems.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Nothing is imported until every row is fixed, so a file is added whole
          or not at all.
        </p>
      )}
    </div>
  );
}
