# Exam Noble upgrade — progress

The plan is in [plan.md](plan.md). This log is updated at the end of each
phase.

## Decisions (6 December 2026)

- **Store policy: compliant.**
  - Locked Premium screens in the app explain the feature and offer "Check
    again".
  - There are no links, prices or purchase wording.
  - A link-out switch exists per platform but stays **off**, so it can be
    enabled only where a store allows it.
- **Email: pluggable sender, no provider yet.**
  - Verification and reset emails are logged in development and on the
    demo.
  - Production sign-up needs a provider (Resend is the default choice)
    before launch.
- **Domain: the Vercel address for now.**
  - Every URL comes from environment variables, so moving to a custom
    domain is a configuration change.
- **Brand assets and contact details: made in code for now.**
  - The wordmark and monogram are temporary.
  - Contact details come from environment variables, and the defaults are
    clearly marked for replacement.

## Phase 1 — Audit and planning ✅

- Audited the mobile app, API, website/admin, auth, payments and
  entitlements. The findings are in plan.md §1.
- **Main finding**: there's no production sign-in yet. Student email and
  phone sign-in, and admin sign-in, work only in development or demo mode.
- Checked the Apple and Google rules for linking out to web payments; see
  plan.md §2.
- Listed the migrations and API changes (plan.md §3) and the breaking
  changes (plan.md §4).

## Phase 2 — Branding ✅

- **Name**:
  - "Exam Noble" is now used in the mobile app (`src/brand.ts` is the
    single source), `app.json`, the admin title and sidebar, the `/pay` and
    `/join` pages, the API's Swagger title and the README.
  - Tests are updated.
- **Mark**:
  - A serif N inside a gold laurel on the brand green, drawn by
    `infrastructure/scripts/brand-assets.mjs`.
  - The script writes the iOS/store icon, the Android adaptive icon, the
    splash mark, the website favicon (`icon.svg`), the Apple touch icon and
    `public/brand-mark.svg`.
  - Re-run the script after changing it.
- **URL schemes**:
  - The app registers `examnoble://` and keeps `exam-prep://`, so links
    shared before the rename still open the app.
- **Intentionally kept** (renaming would sign students out or make a
  different app):
  - the bundle id `ng.examprep.student`
  - the `@exam-prep/*` package names
  - SecureStore and SQLite keys
  - the Docker and database names
  - the `exam-prep.invalid` development accounts
- **Native projects**:
  - Native projects are generated (`ios/` and `android/` are gitignored).
  - The new icon and name appear after `npx expo prebuild` or the next
    native build.

## Phase 3 — Website, registration and sign-in ✅

**API** (`apps/api/src/modules/accounts/`)
- Production accounts: `POST auth/register`, `sign-in`, `refresh`, `sign-out`,
  `verify-email`, `verify-email/resend`, `password/forgot`, `password/reset`,
  `GET auth/me`, `POST auth/me/delete`.
- Sessions: 15-minute access tokens plus rotating refresh tokens (web 30 days,
  app 90 days). A reused refresh token ends that whole sign-in.
- App sign-in: OAuth 2 authorisation code with PKCE (`auth/authorize`,
  `auth/token`). Codes last 60 seconds, work once, and only go to
  `examnoble://auth` or `exam-prep://auth`. No password or token ever travels
  in a URL.
- Email links and codes are stored only as hashes. Emails go through Resend
  when `RESEND_API_KEY` is set; otherwise they're logged.
- Deleting an account clears name, email, password, student code and study
  history, and signs out everywhere. Payment rows are kept without personal
  details; friend challenges stay for the other player as "Deleted account".
- `admin:create` job makes the first real admin from env vars (with an audit
  log row).
- Migration `20261209000000_production_accounts` (additive: new columns are
  nullable, three new tables). Applied locally, later to production.

**Website** (`apps/admin`)
- Landing page at `/`; admin moved to `/admin` (signed-in admins only).
- `/register`, `/sign-in`, `/forgot-password`, `/reset-password`,
  `/verify-email`, `/account`, `/oauth/authorize`, `/privacy`, `/terms`,
  `/refunds`.
- Session in httpOnly cookies; `proxy.ts` refreshes the access cookie.
- Sign-in pages opened from the app show no site links or prices.
- `/pay?code=…&plan=…` is prefilled from the account page. (Full rework in
  Phase 4.)

**Checked in the browser (local API + database)**
- Register: terms required, typed values kept on error; success lands on
  `/account?welcome=1` with the verify banner.
- Verify link works once; second use shows "That link didn't work".
- App sign-in: Continue issues a code to `examnoble://auth` with `state`;
  "Different account" signs out and returns through sign-in to the same
  consent page; wrong password shows an error; a tampered `redirect_uri` is
  refused before anything else.
- Refresh: a request with only the refresh cookie gets new cookies and the
  page; replaying the old refresh token sends you to sign-in.
- Delete from `/account` signs out and shows a notice on the home page.
- Mobile width (375px): header and forms fit.

**Needs you**
- Review `/terms`, `/privacy` and `/refunds` (refund rules: full refund for
  double charges, failed unlocks, unauthorised payments, or within 7 days if
  Premium wasn't used). They aren't legal advice; have them checked.
- Real `COMPANY_LEGAL_NAME`, `SUPPORT_EMAIL`, a Resend key and a sending
  domain before launch.

## Phase 4 — Web payments and entitlements ✅

**Plans in the database**
- New `Plan` table, seeded with today's two plans (Monthly ₦1,500 / 30 days;
  Exam season pass ₦4,000 / 90 days). The season pass description no longer
  mentions JAMB.
- `GET payments/plans` reads it; only plans marked on sale are shown or sold.
- Each checkout records the plan's length on the subscription, so a later
  price or length change never alters what someone already bought.

**Buying Premium on the website**
- Signed-in students: `/pay` shows the plans and goes straight to Paystack
  for their own account (`POST payments/checkout/account`).
- Parents: the student-code flow is kept, restyled, and still needs no sign-in.
- `/pay/complete` confirms with Paystack and shows the end date; students get
  a link back to their account.
- No payment links anywhere in the app (store policy decision).

**Entitlements**
- `GET subscriptions/me` now also returns `features` (what Premium unlocks)
  and `source` (`payment` or `grant`). Existing fields are unchanged, so the
  current app keeps working.

**Admin** (`/admin`, admins only, every change in the audit log)
- Students: search by name, email or code; a student page with Premium
  periods, payments and audit history.
- Give Premium (days + reason), added after any time already owned.
- Revoke one Premium period (reason required).
- Payments: filter by status; "Mark refunded" records a refund made in the
  Paystack dashboard and removes the Premium it paid for. It does not move
  money.
- Plans and prices: edit name, description, price, days, order, on sale; add
  plans. Plans can be hidden but not deleted.
- API: `GET/POST admin/plans`, `PATCH admin/plans/:id`, `GET admin/students`,
  `GET admin/students/:id`, `POST admin/students/:id/grant`,
  `GET admin/subscriptions`, `POST admin/subscriptions/:id/revoke`,
  `GET admin/payments`, `POST admin/payments/:id/refund`.

**Also changed**
- The API now accepts browser calls from `WEBSITE_URL` as well as
  `ADMIN_URL` (needed once the website has its own domain).

**Migration** `20261210000000_plans_and_grants` — additive (new enum, new
nullable columns, new `Plan` table with the two plans). Applied locally and in
production (6 December 2026).

**Checked (local API + Paystack test mode)**
- Student can't reach admin routes (403); bad grant input rejected.
- Two grants stack (14 + 7 days); revoking one leaves the other.
- Hiding a plan removes it from sale and blocks checkout for it.
- Signed-in student: `/pay` → Paystack test "Success" → `/pay/complete`
  shows Premium active, stacked after the granted time.
- Parent: student code lookup shows the masked name, current Premium and the
  plan from the link.
- Refund: marks the payment refunded, removes that paid period only, can't be
  repeated; all actions appear in the student's audit log.

**Known limits**
- Revoking one period doesn't shorten later stacked periods; revoke each one
  to remove Premium completely.
- Plan changes are logged against the plan id; there's no plan history screen
  yet.

## Phase 5 — Mobile changes (code done; device test pending)

**Sign-in through the website**
- The sign-in screen has two buttons, **Sign in** and **Create an account**,
  plus **Continue as guest**. Both open the website in the phone's secure
  sign-in browser (`expo-web-browser`, ASWebAuthenticationSession on iOS) and
  come back signed in. "Create an account" opens registration first, then
  continues to the same sign-in.
- OAuth 2 code + PKCE (S256): a random verifier and `state` per attempt, the
  return address must carry the same `state`, and the code is exchanged at
  `auth/token`. The app never handles the password.
- The native email, phone, "Google" and development sign-in forms are
  removed. (Their API endpoints are untouched, for older app versions.)

**Sessions**
- SecureStore keeps the access token, refresh token and their expiry times.
- Tokens renew a minute before the 15-minute access token ends, every 30
  seconds while due, and when the app comes back to the foreground. Offline,
  the student stays signed in until the server can answer.
- A refresh the server rejects (signed out elsewhere, password reset,
  account deleted) signs the app out.
- Sessions saved by older versions (no refresh token) are dropped, so those
  students sign in again once.
- Sign out also ends the session on the server.

**Account deletion in the app** (App Store 5.1.1(v), Google Play)
- Profile → Account → **Delete account** → password → confirm. It deletes the
  account on the server and removes that account's data from the phone.

**Premium screens**
- Unchanged in the default build: they explain the lock and offer **Check
  again**; there are no prices or purchase links.
- `EXPO_PUBLIC_EXTERNAL_PURCHASE_LINK=on` adds "Continue on the website". Keep
  it off for Nigerian storefronts.

**Config**
- `EXPO_PUBLIC_WEBSITE_URL` is now required (the sign-in page). Set it in the
  EAS build environment too.
- New native pieces (`expo-web-browser`, the `examnoble://` scheme, new
  icon, splash and name) need a fresh native build: `expo prebuild` / `expo run:ios`
  or an EAS build.

**Checked**
- Unit tests (52 in the app, including new ones for PKCE, the return address,
  refresh timing, old sessions and clearing a deleted account's data).
- Typecheck and an iOS JavaScript bundle export.
- The server half of the flow was checked in Phase 3 (consent page, code
  issue, exchange, refresh, replay).
- **Not yet checked on a device or simulator.**

## Phase 6 — Testing (done)

- New end-to-end suite, `apps/api/test/e2e/flows.e2e.mjs` (24 flows: accounts,
  sessions, app sign-in, password reset, Premium, admin, deletion). Run with
  `pnpm --filter @exam-prep/api test:e2e` against a local API.
- It found one bug: an app sign-in code could be retried after a wrong PKCE
  verifier. Fixed: the code is spent on the first attempt.
- All suites pass: lint, types, website build, API 20, app 52, e2e 24.
- Full results and what wasn't tested: `testing-report.md`.

## Phase 7 — Production review (done)

- Security fixes: frame-blocking and other security headers on the website;
  exact Paystack host check (server and browser); return-path check rejects
  control characters.
- Store policy checked against the finished build: `store-policy.md`.
- Docs: `api.md` (endpoints), `deployment.md` (variables and launch
  checklist), `open-issues.md`.
- **Launch blocker:** the Vercel deployment still runs in demo mode with
  development sign-in; switch it off before taking live payments.

## Admin security — owner, two-factor, Google, invitations (6 December 2026)

Decisions: the first account made at `/admin/setup` becomes the **owner**
(closes for good afterwards); sign-in with password or **Google**; two-factor
(authenticator app + 10 backup codes) **required for every admin**, not shown
to students; only the owner invites, removes, resets two-factor for, or hands
ownership to other admins.

- Migration `20261211000000_admin_security` (applied locally, and to
  production on 8 December 2026).
- API: `two-factor.ts` (TOTP, RFC 6238, encrypted secrets, replay guard),
  `google.ts` (OIDC code + PKCE, verified-email linking), `admin-access.ts`
  (setup, invitations, team). Admin routes now require a two-factor session.
- Website: `/admin/setup`, `/admin/two-factor`, `/admin/invite`,
  `/sign-in/two-factor`, `/register/google`, `/auth/google/*`, and
  **Admins and security** (`/admin/team`) in the admin.
- Tests: API unit 23, e2e 33 (8 new admin flows), Google flow against a local
  stand-in for Google's token endpoint (16 checks). Browser: owner sign-in
  with two-factor, invite, accept, two-factor setup, backup codes, non-owner
  team view.
- Not tested against real Google (needs a Google Cloud client).

## Free trial, guest exam and tab headers (8 December 2026)

- **14-day free trial.** Every student account has Premium free for 14 days
  from sign-up. It's worked out from the account's creation date (no new
  table, no migration). `subscriptions/me` returns `source: 'trial'` and plan
  "Free trial". Paid or granted time bought during the trial starts when the
  trial ends. Accounts older than 14 days don't get a trial.
- **Guests** get the same 14 days on the phone, from first use (stored in
  SQLite). Signing in switches to the account's trial.
- **Guest exam.** A guest's exam is saved on the phone and can be changed
  (Home chip, Profile, Settings, Practice/Mocks/Progress). On sign-in it
  moves to an account that has no exam yet; an account's exam stays fixed.
- **Tabs.** Practice, Mocks and Progress now have the brand-green header like
  Home, Compete and Profile; the status bar is light on every tab.
- Checked: API tests 24, app tests 52, types, lint; simulator (guest:
  change exam, green headers, trial unlocks the mock).
- **Needs:** deploy the API for the account trial.

## Junior WAEC Mathematics (8 December 2026)

- Original Junior WAEC (BECE level) Mathematics written for the app: 4
  practice sets × 5 questions (Number and numeration, Algebra, Geometry and
  mensuration, Statistics and probability) with worked steps and feedback
  for every wrong option, plus a 10-question, 15-minute mock
  (`src/data/junior-waec-math.ts`).
- `src/data/study-content.ts` maps each exam to its subject, sets and mock.
  Practice, Mocks, Progress, Home, the study plan, Profile, Compete and
  Notifications read it instead of checking for Senior WAEC.
- Local schema 10 adds the new sets to phones that already have the app.
- Still Senior-only: friend challenges, the weekly challenge and the
  downloadable question pack (all served by the API).
- Checked: app tests 56 (4 new), types, lint; simulator (switch to Junior,
  study plan, a Junior question with feedback).
- **Needs:** a subject-teacher review of the questions before launch.

## Common Entrance Mathematics (8 December 2026)

- Original Primary 6 (National Common Entrance) Mathematics written for the
  app: 4 practice sets × 5 questions (Numbers and place value, Fractions and
  decimals, Measurement and shapes, Everyday problems) with worked steps and
  feedback for every wrong option, plus a 10-question, 15-minute mock
  (`src/data/common-entrance-math.ts`). Answers are spread across A–D.
- All three exams now have practice, mocks, progress and a daily study plan.
- Local schema 11 adds the sets to phones that already have the app.
- Checked: app tests 57, types, lint; simulator (Common Entrance listed with
  practice and mocks, study plan suggests a Common Entrance set).
- **Needs:** a primary-school maths teacher's review before launch.

## Every admin section built (9 December 2026)

- **Reports:** students, Premium now (paying / given / trial), sign-ups per
  day (7, 30 or 90 days), students by exam, money received by month,
  friend challenges. Practice done offline on phones isn't sent to the
  server, so it isn't counted.
- **Settings:** a launch checklist read from the server and website
  settings (owner, admin two-factor, Resend, Paystack test/live, webhook
  URL, Google, website URL, two-factor key, legal name, support contact).
  Shows only whether each is set.
- **Subjects** and **Topics:** counts, add a subject, rename either.
- **Bulk question imports:** CSV template; the browser checks every row and
  lists problems by row; the file is imported whole or not at all, as drafts.
- **Mock exams:** the Senior WAEC mock in the bank, what phones have now
  and its time limit, published versions, and the built-in mocks.
- **Challenges:** filter by state and exam, players and scores, close an
  open challenge with a reason.
- **Weekly quizzes:** schedule per exam in Lagos time, no overlaps, cancel
  before anyone starts. (Questions and the app came next; see below.)
- **Leaderboards:** friend-challenge points this week or all time, by exam;
  reset a rude name to "Student".
- **Notifications:** send a message to all students, one exam's students or
  one student. Signed-in students see it at the top of Notifications in the
  app (needs a new app build); the admin sees how many have read it.
- No database migration: every section uses existing tables.
- Forms with a choice of exam or audience keep every field when something is
  refused, so a message can't quietly switch to "All students".
- The admin loading placeholder now says "Loading page".
- Checked: API tests 33 (9 new), app tests 57, types, lint, website build;
  every page in the browser against a local API with test data.

## Weekly quiz in the app (9 December 2026)

- **Admin:** scheduling a quiz now means picking 5–30 reviewed Senior WAEC
  questions (tick them, or "Pick N at random") and a length of 5–60
  minutes. The questions are copied into the quiz when it is scheduled. The
  list shows each quiz's questions, length and best score.
- **Server:** students start one attempt while the quiz is open; questions
  come without answers; each answer is saved as it's chosen; the server
  scores the submit (2 minutes' grace after the deadline, otherwise the saved
  answers count). Place = students who scored higher + 1. Free for every
  signed-in student.
- **App:** Home and Compete show the real schedule ("Next quiz to be
  announced", "Opens …" or "Closes …"). The Weekly Challenge screen covers
  no quiz, upcoming, open (sign in / start / resume), and the result with
  place and worked solutions. The old fixed questions are now a "Practice
  round" that doesn't count.
- **Leaderboards:** weekly quiz correct answers now count as points, with
  their own column in the admin.
- **Migration** `20261212000000_weekly_quiz_questions`: adds quiz length and
  questions to `WeeklyQuiz`, and answers and deadline to `QuizAttempt`.
  Applied to production 9 December 2026.
- Checked: API tests 39 (6 new), app tests 62, types, lint, website build;
  in the browser, scheduling a quiz; in the simulator, signing in, starting,
  leaving and resuming (answers kept on the server), submitting, and the
  result "4th of 5 students so far".

## Last weekly quiz result (9 December 2026)

- New `weekly-quiz/previous?exam=`: the most recent closed quiz. On the
  Weekly Challenge screen, signed-in students who took it see "Your last
  quiz" with their final score and place (no longer "so far") and can open
  the answers and worked solutions. Needs a new app build; no migration.
- A quiz summary's `live` is now false once the quiz has closed.
- Checked: API tests 40, app tests 63, types, lint; in the simulator after
  closing the local quiz: "2/8 · 4th of 5 students", "Closed Wed, 9 Dec",
  and the final result screen.

## Public leaderboard in the app (9 December 2026)

Owner's decisions: a public nickname the student chooses (the account name
stays private); everyone is on the list by default and can hide.

- **Migration** `20261213000000_public_leaderboard`: `UserProfile.publicName`,
  `leaderboardOptIn` now defaults to on, and existing students are switched
  on. Applied to production 9 December; API and admin website deployed.
- **Server:** `leaderboards`, `leaderboards/me` and `PATCH leaderboards/me`
  (see `api.md`). Points are worked out once for both the app and the admin.
  Deleting an account clears the public name too.
- **App:** Leaderboards shows This week / All time for the student's exam,
  the top 20, your place ("7th of 8 students · 2 pts"), "Show me on the
  leaderboard", and choosing or changing your public name. Your own row is
  marked "You". The sample names and the Friends tab are gone.
- **Admin:** the leaderboard shows each public name and who is hidden;
  "Reset public name" clears it (the account name doesn't change).
- Checked: API tests 44 (4 new), app tests 65, types, lint, website build;
  the endpoints against a local server (guests refused on `me`, a 1-letter
  name refused, hiding keeps your place); in the simulator, the list, your
  place, saving a name and your marked row.

## Known limits fixed (10 December 2026)

Owner's decisions: refunds go through Paystack; add phone push for admin
messages; no Sign in with Apple for now; the owner supplies questions for
the other exams.

- **Revoke and refund** move Premium stacked after the removed period
  earlier, so the student loses only that period.
- **Refund** calls Paystack's refund API first; if Paystack refuses, the
  payment stays paid and its reason is shown.
- **Plan history** on Plans and prices, from the audit log.
- **Past weekly quizzes:** the app lists every closed quiz the student took
  (score and place) and opens each one's answers and solutions.
- **Names:** a word filter on public names; friend challenges show the
  public name instead of the account name.
- **Phone push** for admin messages through Expo (`PushDevice` table,
  migration `20261214000000_push_devices`, applied to production 10 December;
  API and admin website deployed).
  Needs an Expo project and push keys (open issue 7) and a new build.
- **Phone study sync:** finished practice sets and mocks go through the
  existing outbox; Reports shows "Study on phones".
- Checked: API tests 55, app tests 68, types, lint, website build; the new
  endpoints against a local server (plan history, past quizzes, push
  registration and removal of dead tokens, sync and the report, the name
  filter, revoke moving a stacked period 10 days earlier); in the simulator,
  the past quizzes list and opening one. Not checked: a real Paystack refund
  and a real push on a phone.
