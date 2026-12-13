# Exam Noble — environment and launch checklist

The general setup (Vercel projects, Neon, Redis, object storage) is in
`docs/deployment.md` and `docs/vercel-demo.md`. This page lists what the
Exam Noble upgrade adds, and what must change before taking real money.

## 1. Stop running as a demo (launch blocker)

The current Vercel deployment is set up as a **demo** (`docs/vercel-demo.md`):
`APP_ENV=development`, `DEMO_DEPLOYMENT=true`, `DEV_AUTH_ENABLED=true`, and
possibly `ADMIN_OPEN_SIGN_IN=true`. In that mode anyone with
`DEV_AUTH_TOKEN` — or anyone at all, if open sign-in is on — can sign in to
the admin, which now grants Premium, revokes plans and marks refunds.

Before switching Paystack to a live key, on **both** Vercel projects:

| Variable | Set to |
| --- | --- |
| `APP_ENV` | `production` |
| `DEMO_DEPLOYMENT` | remove |
| `DEV_AUTH_ENABLED` | `false` (or remove) |
| `ADMIN_OPEN_SIGN_IN` | remove |
| `DEV_AUTH_TOKEN` | remove |

The API refuses to start with `NODE_ENV=production` unless `APP_ENV` is
`production` or the demo flag is set, so this can't be half-done silently.
Then create the real admin (step 4).

## 2. API project variables

| Variable | Value |
| --- | --- |
| `WEBSITE_URL` | The public website, e.g. `https://<project>.vercel.app` now, the real domain later. Used in email links, Paystack's return address and CORS. |
| `PAYMENTS_SITE_URL` | Older setting; `WEBSITE_URL` takes precedence. Leave empty. |
| `ADMIN_URL` | The admin/website project URL (same Next.js app). |
| `PAYSTACK_SECRET_KEY` | `sk_test_…` until launch, then `sk_live_…`. Rotate the test key that has been shared during development. |
| `RESEND_API_KEY` | `re_…` once the sending domain is verified in Resend. Without it, **no email is sent in production** (verification and password-reset links are only logged). |
| `MAIL_FROM` | `Exam Noble <hello@your-domain>` — must be on the verified Resend domain. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in (§4a). Optional. |
| `TWO_FACTOR_KEY` | Optional, 32+ characters (§4a). |
| `REDIS_URL` | Required. Sign-in, registration and checkout refuse requests (503) without it. |

## 3. Website/admin project variables

| Variable | Value |
| --- | --- |
| `API_INTERNAL_URL` | The API URL ending in `/api/v1`. |
| `API_PUBLIC_URL` | Same, if `API_INTERNAL_URL` isn't reachable from browsers (the parent `/pay` page calls the API from the browser). |
| `COMPANY_LEGAL_NAME`, `SUPPORT_EMAIL`, `SUPPORT_PHONE` | Real details; the legal pages and footer show them. |
| `SOCIAL_*_URL` | Optional; empty ones are hidden. |
| `APP_STORE_URL`, `PLAY_STORE_URL` | Once the apps are listed; "Coming soon" shows until then. |

## 4. First admin account (the owner)

The first person to finish `<WEBSITE_URL>/admin/setup` becomes the **owner**:
the first admin, the only one who can invite or remove admins. The page
closes for good once any real admin exists. Because the site is public, open
`/admin/setup` yourself **right after the first deploy** that includes the
admin security changes, before sharing the address.

Every admin must then turn on two-factor authentication (an authenticator
app) before the admin opens; they get 10 backup codes. The owner invites more
admins from **Admins and security** (`/admin/team`): the invite link lasts 7
days and is emailed if Resend is set up, otherwise shown to copy. Invited
admins choose a password or Google.

Recovery (lost phone and backup codes, or no owner), from a machine with the
production `DATABASE_URL`:

```bash
ADMIN_EMAIL=… ADMIN_PASSWORD=… ADMIN_NAME=… pnpm --filter @exam-prep/api admin:create
```

This resets that admin's password **and two-factor** (they set it up again at
next sign-in), and makes them owner if there is none. The password must be at
least 14 characters. Don't store these variables in Vercel.

## 4a. Google sign-in

1. In Google Cloud → APIs & Services → Credentials, create an **OAuth client
   ID** of type *Web application*.
2. Authorised redirect URI: `<WEBSITE_URL>/auth/google/callback` (add the
   real domain's too when it exists).
3. Set on the **API** project: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
   Without them the Google button is hidden.
4. Optional: `TWO_FACTOR_KEY` (32+ random characters) on the API encrypts the
   stored two-factor secrets; without it they are encrypted with a key
   derived from `JWT_SECRET`. Set it before admins turn on two-factor —
   changing it later means every admin sets two-factor up again.

Google is offered on the website (students and admins). It is **hidden when
the sign-in page is opened from the app**, because Apple requires Sign in with
Apple alongside any third-party sign-in in an iOS app (guideline 4.8).
`GOOGLE_TOKEN_URL` is for local tests only and is ignored in production.

## 5. Database

Migrations are additive and already applied to production:
`20261209000000_production_accounts`, `20261210000000_plans_and_grants` (which also
created the Monthly and Exam season plans) and `20261211000000_admin_security`
(owner flag, two-factor, backup codes, Google identities, admin invites;
applied 8 December 2026) and `20261212000000_weekly_quiz_questions` (quiz
length and questions, attempt answers and deadline; applied 9 December
2026) and `20261213000000_public_leaderboard` (public names, leaderboard on
by default; applied 9 December 2026) and `20261214000000_push_devices`
(phones registered for push; applied 10 December 2026). Future runs:

```bash
DATABASE_URL=<direct Neon URL> pnpm --filter @exam-prep/api exec prisma migrate deploy
```

## 6. Paystack dashboard

- Webhook URL: `<API URL>/api/v1/payments/paystack/webhook` (test and live
  each have their own setting).
- Callback URL is sent per payment (`<WEBSITE_URL>/pay/complete`); nothing to
  set in the dashboard.

## 7. Mobile (EAS)

- Set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WEBSITE_URL` in the EAS
  environment for each profile.
- Direct website registration offers plans. Registration opened by the app
  has no pricing or checkout links.
- New native pieces (`expo-web-browser`, the `examnoble://` scheme, new name,
  icon and splash) need a **new native build** — an over-the-air update is
  not enough.
- Coordinate the API and mobile releases. Apply the JAMB and device binding
  migrations, update the website and API, then distribute the mobile update.
  Older builds cannot sign in to the new API. Existing app users sign in again
  after updating to link their installation. A website sign-in does not link a
  phone, and a student can still use the website after linking one.
- For a lost phone or an installation that no longer has its local credential,
  confirm the student’s identity, then open **Students → Mobile device** in
  the admin dashboard and record a reason. The reset ends the existing mobile
  sessions. The student should promptly sign in on the replacement phone.

## 8. Domain change later

When the real domain exists: update `WEBSITE_URL` (API) and the website
project's domain, `EXPO_PUBLIC_WEBSITE_URL` (EAS, new build), `MAIL_FROM`
and the Resend domain. Old app builds keep opening the Vercel URL, so keep it
serving (Vercel does by default).
