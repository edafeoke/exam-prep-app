import { SignInForm } from '@/components/sign-in-form';
import { developmentSignInAvailable } from '@/lib/dev-auth';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default function SignInPage() {
  const development = developmentSignInAvailable();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-3xl">
          Administrator sign-in
        </CardTitle>
        <CardDescription>
          {development
            ? 'Use the development token generated in the project’s .env file.'
            : 'Administrator sign-in is unavailable on this installation.'}
        </CardDescription>
      </CardHeader>
      {development && (
        <CardContent>
          <SignInForm />
        </CardContent>
      )}
    </Card>
  );
}
