import type { SignInResult } from '@exam-prep/shared-types';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { ApiError, callApi } from '@/lib/session';
import {
  continueSignIn,
  googleFlowCookie,
  googleTicketCookie,
  stepCookie,
} from '@/lib/sign-in-steps';

type Flow = {
  state: string;
  nonce: string;
  verifier: string;
  next: string;
  intent: 'sign-in' | 'invite';
  invite: string;
  redirectUri: string;
};

function readFlow(value: string | undefined): Flow | null {
  try {
    const flow = JSON.parse(value ?? '') as Partial<Flow>;
    return typeof flow.state === 'string' &&
      typeof flow.nonce === 'string' &&
      typeof flow.verifier === 'string' &&
      typeof flow.redirectUri === 'string'
      ? (flow as Flow)
      : null;
  } catch {
    return null;
  }
}

/** Google sends the visitor back here with a one-time code. */
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const flow = readFlow(jar.get(googleFlowCookie)?.value);
  jar.delete(googleFlowCookie);
  const params = request.nextUrl.searchParams;
  const back = (problem: string) => {
    if (flow?.intent === 'invite' && flow.invite)
      redirect(`/admin/invite?token=${encodeURIComponent(flow.invite)}&google=${problem}`);
    redirect(`/sign-in?google=${problem}`);
  };
  if (!flow || params.get('state') !== flow.state) back('expired');
  if (params.get('error') || !params.get('code')) back('cancelled');

  let result: SignInResult;
  try {
    result = await callApi<SignInResult>('auth/google', {
      body: {
        code: params.get('code'),
        codeVerifier: flow!.verifier,
        nonce: flow!.nonce,
        redirectUri: flow!.redirectUri,
      },
    });
  } catch (error) {
    back(error instanceof ApiError && /verified/i.test(error.message) ? 'unverified' : 'failed');
  }

  if (flow!.intent === 'invite' && flow!.invite && result!.kind === 'new-account') {
    jar.set(googleTicketCookie, result!.ticket, stepCookie(15 * 60));
    redirect(`/admin/invite?token=${encodeURIComponent(flow!.invite)}&google=1`);
  }
  return continueSignIn(result!, flow!.next);
}
