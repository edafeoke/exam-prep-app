import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

const features = [
  'Practice questions for Common Entrance, Junior WAEC, Senior WAEC and JAMB',
  'Step-by-step explanations for every answer',
  'Daily streaks, badges and weekly challenges',
  'Works offline once questions are saved',
];

/** Accept only a small whole number, so the page never echoes arbitrary text. */
function streakFrom(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  const streak = Number(raw);
  return Number.isInteger(streak) && streak > 0 && streak < 10_000
    ? streak
    : null;
}

/** Accept only an invite code's own letters, so nothing else is echoed. */
function challengeFrom(value: string | string[] | undefined) {
  const raw = (Array.isArray(value) ? value[0] : value)?.toUpperCase() ?? '';
  return /^[234679ABCDEFGHJKMNPQRTUVWXYZ]{4}-[234679ABCDEFGHJKMNPQRTUVWXYZ]{4}$/.test(
    raw,
  )
    ? raw
    : null;
}

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const streak = streakFrom(params.streak);
  const challenge = challengeFrom(params.challenge);
  const stores = [
    { label: 'Download on the App Store', url: process.env.APP_STORE_URL },
    { label: 'Get it on Google Play', url: process.env.PLAY_STORE_URL },
  ].filter((store): store is { label: string; url: string } =>
    Boolean(store.url),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">
          {challenge
            ? 'Your friend challenged you to a Maths battle ⚔️'
            : streak
              ? `Your friend is on a ${streak}-day study streak 🔥`
              : 'Your friend invited you to study together 📚'}
        </CardTitle>
        <CardDescription>
          Exam Noble helps you practise a little every day and walk into your
          exam ready.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {challenge && (
          <div className="rounded-md border px-4 py-3 text-center">
            <p className="text-sm text-muted-foreground">Challenge code</p>
            <p className="font-mono text-2xl font-semibold tracking-widest">
              {challenge}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Open the app, go to Compete, then Play a friend, and enter this
              code.
            </p>
          </div>
        )}
        <ul className="space-y-2 text-sm">
          {features.map((feature) => (
            <li key={feature} className="flex gap-2">
              <span aria-hidden className="text-primary">
                ✓
              </span>
              {feature}
            </li>
          ))}
        </ul>
        {stores.length > 0 ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            {stores.map((store) => (
              <a
                key={store.url}
                href={store.url}
                className={buttonVariants({ className: 'flex-1' })}
              >
                {store.label}
              </a>
            ))}
          </div>
        ) : (
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            Coming soon to the App Store and Google Play.
          </p>
        )}
        <a
          href={
            challenge
              ? `exam-prep://friend-challenge?code=${challenge}`
              : 'exam-prep://home'
          }
          className={buttonVariants({
            variant: 'outline',
            className: 'w-full',
          })}
        >
          {challenge
            ? 'Open the challenge in the app'
            : 'I already have the app'}
        </a>
      </CardContent>
    </Card>
  );
}
