'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type QuestionBank as QuestionBankData,
  type QuestionBankEntry,
  type QuestionDraft,
  questionDraftSchema,
  type QuestionPack,
} from '@exam-prep/validation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { readAdminApi } from '@/lib/api';

const bankKey = ['question-bank'];
const letters = ['A', 'B', 'C', 'D'];
type BankAction =
  | { kind: 'save'; draft: QuestionDraft; entry?: QuestionBankEntry }
  | { kind: 'review'; entry: QuestionBankEntry }
  | { kind: 'publish' };

export function QuestionBank() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string>();
  const bank = useQuery({
    queryKey: bankKey,
    queryFn: () => readAdminApi<QuestionBankData>('questions'),
  });
  const action = useMutation({
    mutationFn: async (operation: BankAction) => {
      if (operation.kind === 'publish') {
        return readAdminApi<QuestionPack>('questions/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
      }
      const editing = operation.entry;
      const suffix = editing ? `/${editing.id}` : '';
      const reviewing = operation.kind === 'review';
      return readAdminApi<QuestionBankEntry>(
        `questions${suffix}${reviewing ? '/review' : ''}`,
        {
          method: editing && !reviewing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(operation.kind === 'save' ? operation.draft : {}),
            ...(editing ? { revision: editing.revision } : {}),
          }),
        },
      );
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: bankKey });
      if ('id' in saved) setSelected(saved.id);
    },
  });
  function select(id?: string) {
    action.reset();
    setSelected(id);
  }
  if (bank.isPending) return <p role="status">Loading question bank…</p>;
  if (bank.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert">{bank.error.message}</p>
        <Button variant="outline" onClick={() => void bank.refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  const { questions, latestVersion } = bank.data;
  const entry = questions.find(({ id }) => selected === id);
  const reviewed = questions.filter((item) => item.reviewed).length;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Senior WAEC General Mathematics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {latestVersion
                ? `Live pack · Version ${latestVersion}`
                : 'No pack published'}
              {' · '}
              {reviewed} of {questions.length} reviewed
            </p>
            <Button
              disabled={
                action.isPending ||
                reviewed === 0 ||
                reviewed !== questions.length
              }
              onClick={() => action.mutate({ kind: 'publish' })}
            >
              Publish offline pack
            </Button>
            {action.data && 'version' in action.data && (
              <p role="status" className="text-sm">
                Version {action.data.version} is available to download.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Questions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button
              variant="outline"
              disabled={action.isPending}
              onClick={() => select()}
            >
              New question
            </Button>
            {questions.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Add an original question to get started.
              </p>
            )}
            {questions.map((question) => (
              <button
                key={question.id}
                type="button"
                disabled={action.isPending}
                aria-pressed={question.id === entry?.id}
                onClick={() => select(question.id)}
                className="rounded-lg border p-3 text-left text-sm aria-pressed:border-primary aria-pressed:bg-muted hover:bg-muted disabled:opacity-50"
              >
                <span className="block font-medium">{question.prompt}</span>
                <span className="mt-1 block text-muted-foreground">
                  {question.topic} ·{' '}
                  {question.kind === 'PRACTICE' ? 'Practice' : 'Mock exam'} ·{' '}
                  {question.reviewed ? 'Reviewed' : 'Needs review'}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-col gap-3">
        {action.isError && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 text-sm text-destructive"
          >
            {action.error.message}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                action.reset();
                void bank.refetch();
              }}
            >
              Refresh question bank
            </Button>
          </div>
        )}
        <QuestionEditor
          key={entry ? `${entry.id}:${entry.revision}` : 'new'}
          entry={entry}
          pending={action.isPending}
          onSave={(draft) => action.mutate({ kind: 'save', draft, entry })}
          onReview={() => {
            if (entry) action.mutate({ kind: 'review', entry });
          }}
        />
      </div>
    </div>
  );
}

type EditorFields = Omit<QuestionDraft, 'steps'> & { solution: string };

function QuestionEditor({
  entry,
  pending,
  onSave,
  onReview,
}: {
  entry?: QuestionBankEntry;
  pending: boolean;
  onSave: (draft: QuestionDraft) => void;
  onReview: () => void;
}) {
  const { register, handleSubmit, setError, formState } = useForm<EditorFields>(
    {
      defaultValues: {
        topic: entry?.topic ?? '',
        kind: entry?.kind ?? 'PRACTICE',
        prompt: entry?.prompt ?? '',
        options: entry?.options ?? ['', '', '', ''],
        answerIndex: entry?.answerIndex ?? 0,
        solution: entry?.steps.join('\n') ?? '',
      },
    },
  );
  const selectStyle = 'h-9 w-full rounded-lg border bg-background px-2 text-sm';
  return (
    <Card>
      <CardHeader>
        <CardTitle>{entry ? 'Edit question' : 'New question'}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(({ solution, ...fields }) => {
            const parsed = questionDraftSchema.safeParse({
              ...fields,
              answerIndex: Number(fields.answerIndex),
              steps: solution
                .split(/\r?\n/)
                .map((step) => step.trim())
                .filter(Boolean),
            });
            if (!parsed.success) {
              setError('root', {
                message: parsed.error.issues
                  .map(({ path, message }) => `${path.join('.')} — ${message}`)
                  .join(' · '),
              });
              return;
            }
            onSave(parsed.data);
          })}
        >
          <fieldset disabled={pending}>
            <FieldGroup>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="topic">Topic</FieldLabel>
                  <Input
                    id="topic"
                    required
                    maxLength={80}
                    {...register('topic')}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="kind">Use in</FieldLabel>
                  <select
                    id="kind"
                    className={selectStyle}
                    {...register('kind')}
                  >
                    <option value="PRACTICE">Practice</option>
                    <option value="MOCK">Mock exam</option>
                  </select>
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="prompt">Question</FieldLabel>
                <Textarea
                  id="prompt"
                  required
                  maxLength={600}
                  {...register('prompt')}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                {letters.map((letter, index) => (
                  <Field key={letter}>
                    <FieldLabel htmlFor={`option-${letter}`}>
                      Option {letter}
                    </FieldLabel>
                    <Input
                      id={`option-${letter}`}
                      required
                      maxLength={160}
                      {...register(`options.${index}`)}
                    />
                  </Field>
                ))}
              </div>
              <Field>
                <FieldLabel htmlFor="answer">Correct option</FieldLabel>
                <select
                  id="answer"
                  className={selectStyle}
                  {...register('answerIndex')}
                >
                  {letters.map((letter, index) => (
                    <option key={letter} value={index}>
                      {letter}
                    </option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="solution">Worked solution</FieldLabel>
                <Textarea
                  id="solution"
                  required
                  rows={5}
                  aria-describedby="solution-help"
                  {...register('solution')}
                />
                <p id="solution-help" className="text-sm text-muted-foreground">
                  Enter two to six steps, one per line.
                </p>
              </Field>
              {formState.errors.root?.message && (
                <p role="alert" className="text-sm text-destructive">
                  {formState.errors.root.message}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit">
                  {entry ? 'Save changes' : 'Save draft'}
                </Button>
                {entry && !entry.reviewed && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={formState.isDirty}
                    onClick={onReview}
                  >
                    Mark reviewed
                  </Button>
                )}
              </div>
              {entry?.reviewed && (
                <p className="text-sm text-muted-foreground">
                  Reviewed. Saving changes requires another review.
                </p>
              )}
            </FieldGroup>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
