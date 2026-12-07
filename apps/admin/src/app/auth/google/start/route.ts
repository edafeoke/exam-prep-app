import { createHash, randomBytes } from 'node:crypto';
import type { SignInProviders } from '@exam-prep/shared-types';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/next-path';
import { callApi } from '@/lib/session';
import { googleFlowCookie, stepCookie } from '@/lib/sign-in-steps';

const random = (bytes: number) => randomBytes(bytes).toString('base64url');

/** Sends the visitor to Google, remembering where to come back to. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const intent = params.get('intent') === 'invite' ? 'invite' : 'sign-in';
  const invite = intent === 'invite' ? (params.get('invite') ?? '') : '';
  const next = safeNext(params.get('next') ?? '', '');
  const providers = await callApi<SignInProviders>('auth/providers').catch(
    () => ({ google: null }),
  );
  if (!providers.google)
    return NextResponse.redirect(new URL('/sign-in?google=unavailable', request.url));

  const state = random(24);
  const nonce = random(24);
  const verifier = random(48);
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: providers.google.clientId,
    redirect_uri: providers.google.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();

  const response = NextResponse.redirect(url);
  response.cookies.set(
    googleFlowCookie,
    JSON.stringify({
      state,
      nonce,
      verifier,
      next,
      intent,
      invite,
      redirectUri: providers.google.redirectUri,
    }),
    stepCookie(10 * 60),
  );
  return response;
}
