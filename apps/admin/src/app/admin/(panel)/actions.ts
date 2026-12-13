'use server';

import type { AdminInviteCreated } from '@exam-prep/shared-types';
import { revalidatePath } from 'next/cache';
import { ApiError, callApi } from '@/lib/session';

export type AdminFormState = { error?: string; done?: string };

const text = (form: FormData, key: string) =>
  String(form.get(key) ?? '').trim();

async function run(
  work: () => Promise<unknown>,
  done: string,
  paths: string[],
): Promise<AdminFormState> {
  try {
    await work();
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Try again.',
    };
  }
  for (const path of paths) revalidatePath(path);
  return { done };
}

/** Validation errors arrive as a list in `details`; show the first. */
export async function grantPremium(_: AdminFormState, form: FormData) {
  const id = text(form, 'studentId');
  return run(
    () =>
      callApi(`admin/students/${encodeURIComponent(id)}/grant`, {
        auth: true,
        body: { days: Number(text(form, 'days')), note: text(form, 'note') },
      }),
    'Premium added.',
    [`/admin/students/${id}`, '/admin/subscriptions'],
  );
}

export async function resetStudentDevice(_: AdminFormState, form: FormData) {
  const id = text(form, 'studentId');
  return run(
    () => callApi(`admin/students/${encodeURIComponent(id)}/reset-mobile-device`, {
      auth: true,
      body: { reason: text(form, 'reason') },
    }),
    'Phone link cleared. The student can sign in on their replacement phone.',
    [`/admin/students/${id}`],
  );
}

export async function revokeSubscription(_: AdminFormState, form: FormData) {
  const id = text(form, 'subscriptionId');
  return run(
    () =>
      callApi(`admin/subscriptions/${encodeURIComponent(id)}/revoke`, {
        auth: true,
        body: { reason: text(form, 'reason') },
      }),
    'Premium period revoked.',
    [`/admin/students/${text(form, 'studentId')}`, '/admin/subscriptions'],
  );
}

export async function refundPayment(_: AdminFormState, form: FormData) {
  const id = text(form, 'paymentId');
  return run(
    () =>
      callApi(`admin/payments/${encodeURIComponent(id)}/refund`, {
        auth: true,
        body: { reason: text(form, 'reason') },
      }),
    'Refund sent through Paystack and Premium removed.',
    [
      `/admin/students/${text(form, 'studentId')}`,
      '/admin/payments',
      '/admin/subscriptions',
    ],
  );
}

function planBody(form: FormData) {
  return {
    name: text(form, 'name'),
    description: text(form, 'description'),
    days: Number(text(form, 'days')),
    // Admins type naira; the API stores kobo.
    amountMinor: Math.round(Number(text(form, 'naira')) * 100),
    active: form.get('active') === 'on',
    sortOrder: Number(text(form, 'sortOrder') || '0'),
  };
}

export async function savePlan(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/plans/${encodeURIComponent(id)}`, {
        auth: true,
        method: 'PATCH',
        body: planBody(form),
      }),
    'Saved. New checkouts use this price; paid time is unchanged.',
    ['/admin/plans', '/'],
  );
}

export async function createPlan(_: AdminFormState, form: FormData) {
  return run(
    () =>
      callApi('admin/plans', {
        auth: true,
        body: { id: text(form, 'id'), ...planBody(form) },
      }),
    'Plan created.',
    ['/admin/plans', '/'],
  );
}

export type InviteFormState = AdminFormState & {
  link?: string;
  emailed?: boolean;
};

/** Invites an administrator; the link is shown too while email isn't set up. */
export async function inviteAdmin(
  _: InviteFormState,
  form: FormData,
): Promise<InviteFormState> {
  try {
    const result = await callApi<AdminInviteCreated>('admin/team/invites', {
      auth: true,
      body: { email: text(form, 'email') },
    });
    revalidatePath('/admin/team');
    return {
      done: result.emailed
        ? `Invitation emailed to ${result.invite.email}.`
        : `Invitation created for ${result.invite.email}. Email isn’t set up yet, so send them this link yourself.`,
      link: result.link,
      emailed: result.emailed,
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Try again.',
    };
  }
}

export async function revokeAdminInvite(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/team/invites/${encodeURIComponent(id)}/revoke`, {
        method: 'POST',
        auth: true,
      }),
    'Invitation cancelled.',
    ['/admin/team'],
  );
}

export async function removeAdmin(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  if (text(form, 'confirm').toUpperCase() !== 'REMOVE')
    return { error: 'Type REMOVE to confirm.' };
  return run(
    () =>
      callApi(`admin/team/${encodeURIComponent(id)}/remove`, {
        method: 'POST',
        auth: true,
      }),
    'Administrator removed.',
    ['/admin/team'],
  );
}

export async function resetAdminTwoFactor(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/team/${encodeURIComponent(id)}/reset-2fa`, {
        method: 'POST',
        auth: true,
      }),
    'Two-factor reset. They’ll set it up again at their next sign-in.',
    ['/admin/team'],
  );
}

export async function transferOwnership(_: AdminFormState, form: FormData) {
  return run(
    () =>
      callApi('admin/team/transfer', {
        auth: true,
        body: { adminId: text(form, 'adminId'), code: text(form, 'code') },
      }),
    'Ownership handed over.',
    ['/admin/team'],
  );
}

export type BackupCodesState = AdminFormState & { codes?: string[] };

export async function replaceBackupCodes(
  _: BackupCodesState,
  form: FormData,
): Promise<BackupCodesState> {
  try {
    const { backupCodes } = await callApi<{ backupCodes: string[] }>(
      'auth/2fa/backup-codes',
      { auth: true, body: { code: text(form, 'code') } },
    );
    return {
      codes: backupCodes,
      done: 'New backup codes made. The old ones no longer work.',
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Try again.',
    };
  }
}

// ── Question bank ────────────────────────────────────────────────

export async function createSubject(_: AdminFormState, form: FormData) {
  return run(
    () =>
      callApi('admin/subjects', {
        auth: true,
        body: { exam: text(form, 'exam'), name: text(form, 'name') },
      }),
    'Subject added.',
    ['/admin/subjects'],
  );
}

export async function renameSubject(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/subjects/${encodeURIComponent(id)}`, {
        auth: true,
        method: 'PATCH',
        body: { name: text(form, 'name') },
      }),
    'Renamed.',
    ['/admin/subjects', '/admin/topics'],
  );
}

export async function renameTopic(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/topics/${encodeURIComponent(id)}`, {
        auth: true,
        method: 'PATCH',
        body: { name: text(form, 'name') },
      }),
    'Renamed. Phones get the new name with the next published pack.',
    ['/admin/topics', '/admin/questions'],
  );
}

export type ImportState = AdminFormState & { imported?: number };

/** Sends questions already checked in the browser; the API checks again. */
export async function importQuestions(
  _: ImportState,
  form: FormData,
): Promise<ImportState> {
  let questions: unknown;
  try {
    questions = JSON.parse(text(form, 'questions'));
  } catch {
    return { error: 'The file couldn’t be read. Choose it again.' };
  }
  try {
    const result = await callApi<{ imported: number; total: number }>(
      'admin/questions/import',
      {
        auth: true,
        body: { questions },
      },
    );
    revalidatePath('/admin/questions');
    revalidatePath('/admin/mock-exams');
    return {
      imported: result.imported,
      done: `${result.imported} question${result.imported === 1 ? '' : 's'} added as drafts. Review them in Questions, then publish.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Try again.',
    };
  }
}

// ── Competition ──────────────────────────────────────────────────

export async function closeChallenge(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/challenges/${encodeURIComponent(id)}/close`, {
        auth: true,
        body: { reason: text(form, 'reason') },
      }),
    'Challenge closed.',
    ['/admin/challenges'],
  );
}

/** Lagos has no daylight saving: local time is always UTC+1. */
const lagos = (local: string) => new Date(`${local}:00+01:00`).toISOString();

export async function scheduleWeeklyQuiz(_: AdminFormState, form: FormData) {
  const start = text(form, 'start');
  const end = text(form, 'end');
  if (!start || !end)
    return { error: 'Choose when the quiz opens and closes.' };
  if (form.getAll('question').length === 0)
    return { error: 'Choose the questions for this quiz.' };
  return run(
    () =>
      callApi('admin/weekly-quizzes', {
        auth: true,
        body: {
          exam: text(form, 'exam'),
          startAt: lagos(start),
          endAt: lagos(end),
          durationMinutes: Number(text(form, 'minutes')),
          questionIds: form.getAll('question').map(String),
        },
      }),
    'Quiz scheduled.',
    ['/admin/weekly-quizzes'],
  );
}

export async function cancelWeeklyQuiz(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/weekly-quizzes/${encodeURIComponent(id)}/cancel`, {
        auth: true,
        method: 'POST',
      }),
    'Quiz cancelled.',
    ['/admin/weekly-quizzes'],
  );
}

export async function resetNickname(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/students/${encodeURIComponent(id)}/reset-nickname`, {
        auth: true,
        body: { reason: text(form, 'reason') },
      }),
    'Public name reset.',
    ['/admin/leaderboards', `/admin/students/${id}`],
  );
}

// ── Notifications ────────────────────────────────────────────────

export async function sendAnnouncement(_: AdminFormState, form: FormData) {
  if (form.get('confirm') !== 'on')
    return { error: 'Tick the box to confirm who gets this message.' };
  const target = text(form, 'audience');
  const audience =
    target === 'all'
      ? { kind: 'all' }
      : target === 'student'
        ? { kind: 'student', studentId: text(form, 'studentId') }
        : { kind: 'exam', exam: target };
  try {
    const result = await callApi<{ recipients: number; pushed?: number }>(
      'admin/announcements',
      {
        auth: true,
        body: {
          title: text(form, 'title'),
          body: text(form, 'body'),
          audience,
        },
      },
    );
    revalidatePath('/admin/notifications');
    return {
      done: `Sent to ${result.recipients} student${result.recipients === 1 ? '' : 's'}${
        result.pushed ? `, and to ${result.pushed} phone${result.pushed === 1 ? '' : 's'}` : ''
      }.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Try again.',
    };
  }
}
