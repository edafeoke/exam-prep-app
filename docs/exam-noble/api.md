# Exam Noble API — accounts, sign-in, plans and payments

Base path: `<API URL>/api/v1`. Every response is `{ "data": … }` or
`{ "error": { "code", "message", "details": [] } }`. Request bodies are
validated with the schemas in `packages/validation`; a failure is a 400 whose
`details` list says which field is wrong.

Auth: `Authorization: Bearer <access token>`. Access tokens last 15 minutes.
"Student", "Admin" below mean the role the token must carry. Rate limits are
per IP unless noted, and **fail closed**: if Redis can't be reached, the
endpoint answers 503 rather than going unlimited.

This page covers what the Exam Noble upgrade added or changed. Question bank,
challenges and the other study endpoints are unchanged (see
`<API URL>/api/docs` for the full Swagger list).

`POST sync/events` (student) now accepts three kinds of event, up to 50 at a
time, each with a UUID `id` and `occurredAt`: `exam-selected { exam }`,
`practice-finished { exam, subject, topic, questions, correct }` and
`mock-finished { exam, mockId, questions, correct, expired }`. The app uses
the attempt's own id, so sending one twice is harmless. Friend challenges
now show each player's public leaderboard name when they've chosen one.

## Accounts (`auth/…`)

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `auth/register` | anyone | name, email, password, exam, terms. Returns `{ kind: 'session', … }`. 8 per 15 min per IP. |
| POST | `auth/sign-in` | anyone | email + password. Wrong password and unknown email get the same answer. Returns `{ kind: 'session', … }`, or `{ kind: 'two-factor', challenge }` for an admin with two-factor on. 20 per 5 min per IP, 8 per 5 min per email. |
| POST | `auth/2fa/verify` | anyone | `{ challenge, code }` — authenticator code or backup code. Challenges last 5 min, 5 tries each; 30 per 5 min per IP. Returns a session marked two-factor. |
| GET | `auth/providers` | anyone | `{ google: { clientId, redirectUri } \| null }`. |
| POST | `auth/google` | the website | `{ code, codeVerifier, nonce, redirectUri, client }` from Google's return. The API swaps the code with Google and checks the ID token. Known account (or same verified email, which is then linked) → session or two-factor; unknown → `{ kind: 'new-account', ticket }` (15 min). |
| POST | `auth/google/register` | anyone | `{ ticket, name, exam, terms }`. New student account from a Google ticket. |
| POST | `auth/refresh` | anyone | `{ refreshToken }`. Rotates the token; replaying an old one ends that whole sign-in. 401 when it has ended. |
| POST | `auth/sign-out` | anyone | `{ refreshToken }`. Ends that sign-in. |
| POST | `auth/verify-email` | anyone | `{ token }` from the email link. Works once. |
| POST | `auth/verify-email/resend` | signed in | 5 per hour per account. |
| POST | `auth/password/forgot` | anyone | Always the same answer. 10 per 15 min per IP, 3 per 15 min per email. |
| POST | `auth/password/reset` | anyone | `{ token, password }`. Ends every sign-in on every device. |
| GET | `auth/me` | signed in | Profile, exam, student code, email-confirmed flag. |
| POST | `auth/me/delete` | signed in | `{ password }`, or `{ confirm: 'DELETE' }` for an account with no password (Google only). Deletes the account and its data; ends every sign-in. The owner can't delete their account; hand over ownership first. |

## Administrators: setup, two-factor, invitations

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `auth/admin-setup` | anyone | `{ open }` — true only while no usable admin exists. |
| POST | `auth/admin-setup` | anyone, once | name, email, password. Creates the **owner**. Serialised with a database lock; closed for good afterwards. |
| POST | `auth/2fa/setup` | signed-in admin | New authenticator secret and `otpauth://` link (not on yet). |
| POST | `auth/2fa/enable` | signed-in admin | `{ code }`. Turns two-factor on, ends other sign-ins, returns 10 backup codes and a new two-factor session. |
| POST | `auth/2fa/backup-codes` | admin | `{ code }`. Replaces the backup codes. |
| POST | `auth/admin-invites/lookup` | anyone | `{ token }` → invited email, inviter, expiry. |
| POST | `auth/admin-invites/accept` | anyone | `{ token, name, password }` or `{ token, name, googleTicket }` (the Google email must match the invite). Creates the admin. |
| GET | `admin/team` | admin | Admins (owner, two-factor state) and pending invites. |
| POST | `admin/team/invites` | owner | `{ email }`. 7-day link; replaces earlier invites to that email; returns the link and whether it was emailed. |
| POST | `admin/team/invites/:id/revoke` | owner | |
| POST | `admin/team/:id/remove` | owner | Removes an admin (account anonymised, sign-ins ended). |
| POST | `admin/team/:id/reset-2fa` | owner | They set two-factor up again at next sign-in. |
| POST | `admin/team/transfer` | owner | `{ adminId, code }` — the owner's own two-factor code. |

Every `admin/…` route needs an admin whose session passed two-factor (403
otherwise). Access tokens carry `tfa`; refresh keeps it. Two-factor secrets
are stored encrypted (AES-256-GCM); codes can't be reused within their 30 s
window. All of these are in the audit log.

Refresh tokens look like `<id>.<secret>`; only a hash is stored.

## App sign-in (OAuth 2 code + PKCE)

The app opens `<WEBSITE_URL>/oauth/authorize?client_id=exam-noble-mobile&redirect_uri=examnoble://auth&response_type=code&code_challenge=<S256>&code_challenge_method=S256&state=<random>`.

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `auth/authorize` | signed-in student (website) | Issues a code for an allowed client and return address (`examnoble://auth`, `exam-prep://auth`). Codes last 60 s. |
| POST | `auth/token` | the app | `grantType: authorization_code`, `clientId`, `redirectUri`, `code`, `codeVerifier`. The code is spent on the first attempt, right or wrong. 30 per 5 min per IP. |

The client id and return addresses live in `appSignInClient`
(`packages/shared-types`), shared by the API, website and app.

## Premium status

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `subscriptions/me` | student | `{ isPremium, plan, expiresAt, features[], source }`. `source` is `PAYMENT` or `GRANT`. Older apps ignore the new fields. |

## Payments (`payments/…`)

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `payments/plans` | anyone | Plans on sale, in order. |
| POST | `payments/lookup` | anyone | `{ studentCode }` → masked name and current Premium (for parents). |
| POST | `payments/checkout` | anyone | `{ studentCode, planId, email }` → Paystack checkout URL. |
| POST | `payments/checkout/account` | student | `{ planId }` → Paystack checkout URL for the signed-in student. 10 per 10 min per account. |
| GET | `payments/status/:reference` | anyone | Payment result for `/pay/complete`. |
| POST | `payments/paystack/webhook` | Paystack | Signature-checked against the raw body. Settles the payment once. |

A paid period starts when the current Premium ends, so buying early never
loses days. Each subscription stores its own number of days, so changing a
plan later doesn't change what someone already bought.

## Admin (`admin/…`, Admin role with two-factor)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `admin/plans` | All plans, including hidden ones. |
| POST | `admin/plans` | New plan: id (lowercase-with-dashes), name, description, `amountMinor` in kobo (≥ ₦100), days (1–730), `sortOrder`, `active`. |
| PATCH | `admin/plans/:id` | Edit a plan. Plans can be hidden, not deleted. |
| GET | `admin/plans/history` | The last 100 plan changes from the audit log: `{ planId, planName, kind: created\|changed, changes: [{ field, from, to }], actor, createdAt }`. |
| GET | `admin/students?q=&page=` | Search by name, email or student code. |
| GET | `admin/students/:id` | Profile, Premium, subscriptions, payments, audit log. |
| POST | `admin/students/:id/grant` | `{ days (1–366), note }`. Complimentary Premium, stacked like a payment. |
| GET | `admin/subscriptions?page=` | Newest first, with the student. |
| POST | `admin/subscriptions/:id/revoke` | `{ reason }`. Works once. Premium stacked after it moves earlier by the time it no longer covers, so the student loses only this period. |
| GET | `admin/payments?status=&page=` | Filter by status. |
| POST | `admin/payments/:id/refund` | `{ reason }`. Refunds the full amount through Paystack's refund API, then ends the period it paid for (later periods move earlier, as with revoke). If Paystack refuses, its reason is returned and nothing changes. Returns `{ refunded, paystackStatus }`; Paystack takes a few days to return the money. |

| GET | `admin/reports?days=7\|30\|90` | Students, Premium now (paying, given, trial), sign-ups per day, students by exam, money received by month, friend challenges, and `study`: practice sets and mocks finished on phones (signed-in students, app builds from December 2026), students, average mock score. |
| GET | `admin/settings` | Setup checklist: owner, admin two-factor, email, Paystack mode, webhook URL, Google, website URL, two-factor key. Never returns secrets. |
| GET | `admin/subjects` | Every exam's subjects with topic and question counts. |
| POST | `admin/subjects` | `{ exam, name }`. Slug made from the name. |
| PATCH | `admin/subjects/:id` | `{ name }`. Slug stays. |
| GET | `admin/topics?subject=` | Topics with question counts and students practising. |
| PATCH | `admin/topics/:id` | `{ name }`. Question-bank topics move their name-hash key too, so later edits stay in the same topic. |
| POST | `admin/questions/import` | `{ questions: QuestionDraft[] }` (1–60). All or none; refuses prompts already in the bank or repeated, and anything past the 60-question limit. Added as drafts. |
| GET | `admin/mock-exams` | Senior WAEC mock questions in the bank and the last 20 published versions. |
| GET | `admin/challenges?state=&exam=&page=` | Friend challenges with players and scores. |
| POST | `admin/challenges/:id/close` | `{ reason }`. Ends an open challenge now. |
| GET | `admin/weekly-quizzes` | Schedule with question count, length, attempt counts and best score. |
| POST | `admin/weekly-quizzes` | `{ exam, startAt, endAt, durationMinutes, questionIds }` (ISO times). 1 hour to 14 days; no overlap per exam; 5–60 minutes; 5–30 reviewed Senior WAEC bank questions, in the order given. The questions are copied into the quiz, so later bank edits don't change it. |
| POST | `admin/weekly-quizzes/:id/cancel` | Only before anyone has started it. |
| GET | `admin/leaderboards?exam=&period=week\|all` | Points = correct answers in friend challenges plus finished weekly quizzes; week from Monday UTC. Each row has the account name and the public name, and whether the student hides from the app's list. |
| POST | `admin/students/:id/reset-nickname` | `{ reason }`. Clears the student's public leaderboard name (they show as "Student" and a code). The account name doesn't change. |
| GET | `admin/announcements` | Messages sent, with how many have been read. |
| POST | `admin/announcements` | `{ title, body, audience: { kind: 'all' } \| { kind: 'exam', exam } \| { kind: 'student', studentId } }`. Also pushed to recipients' registered phones through Expo (best effort); returns `{ id, recipients, pushed }`. |

Every grant, revoke, refund, plan change, subject or topic rename, import,
challenge closing, quiz schedule change, name reset and message is written
to the audit log with the admin's id (and the reason, where there is one).

## Student messages and weekly quiz

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `notifications` | student | The latest 30 messages from the team. |
| POST | `notifications/:id/read` | student | Marks one of your own messages read. |
| POST | `notifications/devices` | student | `{ token, platform: ios\|android }`, an Expo push token. The same phone moves to whoever signed in last. |
| DELETE | `notifications/devices` | student | `{ token }`. On sign-out. |
| GET | `weekly-quiz/current?exam=` | anyone | The quiz running now for that exam, or the next one with questions, or `null`. No questions in it. |
| GET | `weekly-quiz/previous?exam=` | anyone | The most recent closed quiz with questions for that exam, or `null`. Used by older app builds. |
| GET | `weekly-quiz/history?exam=` | student | Your results in closed quizzes for that exam, newest first (up to 20): `{ quizId, endAt, questionCount, correctCount, rank, players }`. Open one with `weekly-quiz/:id/attempt`. |
| GET | `weekly-quiz/:id/attempt` | student | Your attempt, or `null`. While running: questions without answers, your saved answers and the deadline. Once over: score, place (`rank` of `players` finished so far; equal scores share a place) and worked solutions. |
| POST | `weekly-quiz/:id/start` | student | Starts your one attempt while the quiz is open (free for every signed-in student). Deadline = start + quiz length, never after the quiz closes. Calling it again returns the same attempt. |
| POST | `weekly-quiz/:id/answer` | student | `{ question, option }` (option `null` clears). Saved as you go; refused once the attempt has ended. |
| POST | `weekly-quiz/:id/submit` | student | `{ answers: (number\|null)[] }`. Scored on the server. Accepted up to 2 minutes after the deadline; after that the saved answers are scored instead. Submitting again returns the same result. |

## Leaderboards

Points are the same as the admin leaderboard. Students appear by default
under their public name, or "Student" and four characters of their id
(e.g. "Student 3FA2") until they choose one; they can hide. Places come
from everyone with points, so a hidden student still takes up their place.

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `leaderboards?exam=&period=week\|all` | anyone | The top 20 shown students: `{ exam, period, players, entries: [{ rank, name, points }] }`. |
| GET | `leaderboards/me?exam=&period=` | student | `{ optedIn, publicName, shownName, rank, players, points }`. `rank` is null with no points. |
| PATCH | `leaderboards/me` | student | `{ optIn?, publicName? }`. Public name: 3–20 letters or numbers with single spaces, dots, dashes or underscores between them (may end with a dot); `null` goes back to the automatic name. |

## Unchanged, kept for older app versions

`auth/student/email/register`, `auth/student/email/sign-in`,
`auth/student/phone/request`, `auth/student/phone/verify` and
`auth/dev-session` (development only) still work as before.
