'use client';

import { useActionState, useEffect } from 'react';
import { authorizeApp, type FormState } from '@/app/(auth)/actions';
import { FormAlert, SubmitButton } from './form';

type State = FormState & { url?: string };

/** Issues a one-time code and hands it back to the app. */
export function AuthorizeApp({
  name,
  clientId,
  redirectUri,
  codeChallenge,
  state,
}: {
  name: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
}) {
  const [result, action] = useActionState<State, FormData>(authorizeApp, {});
  useEffect(() => {
    if (result.url) window.location.replace(result.url);
  }, [result.url]);
  if (result.url)
    return (
      <FormAlert tone="success">
        Signed in. Returning you to the app… If nothing happens, open Exam
        Noble again.
      </FormAlert>
    );
  return (
    <form action={action} className="flex flex-col gap-4">
      {result.error && <FormAlert>{result.error}</FormAlert>}
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="redirectUri" value={redirectUri} />
      <input type="hidden" name="codeChallenge" value={codeChallenge} />
      <input type="hidden" name="state" value={state} />
      <SubmitButton pending="Opening the app…">Continue as {name}</SubmitButton>
    </form>
  );
}
