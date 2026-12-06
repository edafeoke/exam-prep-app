import { OpenSignIn, SignInForm } from '@/components/sign-in-form';
import { developmentSignInAvailable, openSignInEnabled } from '@/lib/dev-auth';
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
  const open = openSignInEnabled();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-3xl">
          Administrator sign-in
        </CardTitle>
        <CardDescription>
          {open
            ? 'Sign-in is open on this demo. Continue to the dashboard.'
            : development
              ? 'Use the development token generated in the project’s .env file.'
              : 'Administrator sign-in is unavailable on this installation.'}
        </CardDescription>
      </CardHeader>
      {development && (
        <CardContent>{open ? <OpenSignIn /> : <SignInForm />}</CardContent>
      )}
    </Card>
  );
}
