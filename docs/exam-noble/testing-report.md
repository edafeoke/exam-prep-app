# Testing report (Phase 6) — 6 December 2026

Run against the `exam-noble-upgrade` branch on a local API (port 4000), the
local website/admin (port 4300), local Postgres and Redis, and Paystack test
mode.

## Automated

| Suite | Command | Result |
| --- | --- | --- |
| Lint (whole repo) | `pnpm lint` | Pass, 0 warnings |
| Website/admin types | `npx tsc --noEmit -p apps/admin` | Pass |
| Website/admin build | `pnpm --filter @exam-prep/admin build` | Pass, all routes |
| API unit tests | `pnpm --filter @exam-prep/api test` | 23 / 23 (adds RFC 6238 vectors, sealed secrets, ID-token parsing) |
| App types | `npx tsc --noEmit -p apps/mobile` | Pass |
| App unit tests | `pnpm --filter @exam-prep/mobile test` | 52 / 52 |
| App bundle | `expo export --platform ios` (Phase 5) | Pass |
| **End-to-end API flows** (new) | `pnpm --filter @exam-prep/api test:e2e` | 33 / 33 (incl. 8 admin owner / two-factor / invitation flows) |

The end-to-end suite (`apps/api/test/e2e/flows.e2e.mjs`) drives a running API
and refuses anything but a local address unless `E2E_ALLOW_REMOTE=1`. It needs
`E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` and the admin's authenticator secret
(`E2E_ADMIN_TOTP_SECRET` or `E2E_ADMIN_TOTP_FILE`) for the admin checks and
`E2E_API_LOG` to read emailed links from the log. It covers:

- Registration: bad input, duplicate email, the exam fixed at registration.
- Sign-in: wrong and unknown accounts get the same answer; no token, bad token.
- Email confirmation link works once.
- Refresh tokens rotate; replaying one ends that sign-in; sign-out; malformed
  tokens.
- App sign-in: only the app's client and return addresses get codes; a code
  needs the right PKCE verifier, must use the return address it was issued
  for, and **works once even after a wrong attempt**.
- Password reset: same answer for unknown emails, fake tokens refused, a reset
  signs out every device.
- Premium: new accounts are free with no features; students and visitors are
  refused on admin routes; grants unlock, stack and are logged; revoke needs a
  reason and works once; a hidden plan isn't for sale; prices are validated;
  unknown students and plans are reported cleanly.
- Account deletion: needs the password, then the account and its sign-ins are
  gone.
- Administrators: setup is closed once an owner exists; admin routes refuse a
  session without two-factor; wrong and reused codes are refused; backup
  codes work once; only the owner invites, removes and resets; an invite works
  once and only for its email; ownership transfer needs the owner's code.

**Bug found and fixed by this suite:** an app sign-in code survived an
attempt with the wrong PKCE verifier, so it could be tried again. The code is
now spent on the first attempt, before checking, and the challenge is
compared in constant time.

## Manual (browser and Paystack test mode)

- Landing page, pricing from the API, legal pages, store badges ("Coming
  soon"), mobile and desktop widths.
- Register → email link (from the log) → confirmed; sign-in; forgot / reset
  password; account page; change password; sign out; delete account.
- App consent page: signed out → sign-in → back to consent; "Different
  account"; Cancel returns `access_denied`; admin accounts are told to use a
  student account; invalid links are refused.
- Signed-in student buys Exam season pass → Paystack test "Success" →
  `/pay/complete` shows Premium, stacked after granted time.
- Parent pays with a student code (masked name, current Premium).
- Admin: search students, grant, revoke, refund (only the paid period ends),
  edit and hide plans; audit log shows each with the reason.
- Security headers present on every page (`X-Frame-Options: DENY`,
  `frame-ancestors 'none'`, `nosniff`, referrer and permissions policies).

## Not tested

- **The app on a simulator or device** (Phase 5 sign-in through the website,
  token renewal, delete account). Needs a new native build.
- Real email delivery (no Resend key yet).
- Paystack live mode, and the webhook from Paystack's servers to a public
  URL (locally, settlement was confirmed by the status check).
- The production deployment of this branch (not deployed yet).
- Load and performance testing.

## Security review (Phase 7)

| Area | Finding | Action |
| --- | --- | --- |
| Clickjacking of sign-in / app consent pages | No frame protection | **Fixed**: frame-blocking headers on every page |
| Paystack redirect check | `endsWith('paystack.com')` accepted look-alike hosts such as `evilpaystack.com` | **Fixed**: exact host or `.paystack.com`, checked on the server and in the browser |
| Return-path check (`next`) | Didn't reject control characters (`/\t/evil.com` can become `//evil.com` in a browser) | **Fixed** |
| App sign-in code | Reusable after a wrong verifier | **Fixed** (above) |
| Session cookies | httpOnly, SameSite=Lax, Secure in production | OK |
| Passwords and tokens | Hashed; refresh tokens rotate with replay detection; reset ends all sessions | OK |
| Rate limits | On register, sign-in, reset, token exchange, checkout; fail closed without Redis | OK |
| Admin routes | `AdminGuard` (role ADMIN) on every billing route; checked by e2e | OK |
| Development sign-in | Only with `APP_ENV=development` (plus `DEMO_DEPLOYMENT` on Vercel) | **The current Vercel deployment runs in demo mode — must be switched off before launch** (`deployment.md` §1) |
| CORS | Admin and website origins only | OK |
| Secrets | None in the repo; `.env*` ignored | OK — rotate the Paystack test key that was shared during development |
