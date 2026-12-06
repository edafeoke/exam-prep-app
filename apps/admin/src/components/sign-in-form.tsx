'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type DevSignInInput, devSignInSchema } from '@exam-prep/validation';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { readAdminApi } from '@/lib/api';

export function OpenSignIn() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FieldGroup>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(undefined);
          try {
            await readAdminApi('session', { method: 'POST' });
            router.replace('/admin');
            router.refresh();
          } catch (failure) {
            setError(
              failure instanceof Error ? failure.message : 'Sign-in failed',
            );
            setPending(false);
          }
        }}
      >
        {pending ? 'Signing in…' : 'Continue as administrator'}
      </Button>
    </FieldGroup>
  );
}

export function SignInForm() {
  const router = useRouter();
  const { register, handleSubmit, setError, formState } =
    useForm<DevSignInInput>({
      resolver: zodResolver(devSignInSchema),
      defaultValues: { token: '', role: 'ADMIN' },
    });

  return (
    <form
      onSubmit={handleSubmit(async (data) => {
        try {
          await readAdminApi('session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          });
          router.replace('/admin');
          router.refresh();
        } catch (error) {
          setError('root', {
            message: error instanceof Error ? error.message : 'Sign-in failed',
          });
        }
      })}
    >
      <FieldGroup>
        <Field data-invalid={Boolean(formState.errors.token)}>
          <FieldLabel htmlFor="dev-token">Development token</FieldLabel>
          <InputGroup>
            <InputGroupInput
              id="dev-token"
              type="password"
              autoComplete="off"
              aria-invalid={Boolean(formState.errors.token)}
              {...register('token')}
            />
          </InputGroup>
          <FieldError errors={[formState.errors.token]} />
        </Field>
        {formState.errors.root?.message && (
          <Alert variant="destructive">
            <AlertDescription>{formState.errors.root.message}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </FieldGroup>
    </form>
  );
}
