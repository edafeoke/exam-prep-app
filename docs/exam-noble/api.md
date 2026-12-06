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
sync, challenges and the other study endpoints are unchanged (see
`<API URL>/api/docs` for the full Swagger list).

## Accounts (`auth/…`)

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `auth/register` | anyone | name, email, password, exam, terms. Returns a session. 8 per 15 min per IP. |
| POST | `auth/sign-in` | anyone | email + password. Wrong password and unknown email get the same answer. 20 per 5 min per IP, 8 per 5 min per email. |
| POST | `auth/refresh` | anyone | `{ refreshToken }`. Rotates the token; replaying an old one ends that whole sign-in. 401 when it has ended. |
| POST | `auth/sign-out` | anyone | `{ refreshToken }`. Ends that sign-in. |
| POST | `auth/verify-email` | anyone | `{ token }` from the email link. Works once. |
| POST | `auth/verify-email/resend` | signed in | 5 per hour per account. |
| POST | `auth/password/forgot` | anyone | Always the same answer. 10 per 15 min per IP, 3 per 15 min per email. |
| POST | `auth/password/reset` | anyone | `{ token, password }`. Ends every sign-in on every device. |
| GET | `auth/me` | signed in | Profile, exam, student code, email-confirmed flag. |
| POST | `auth/me/delete` | signed in | `{ password }`. Deletes the account and its data; ends every sign-in. |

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

## Admin (`admin/…`, Admin role)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `admin/plans` | All plans, including hidden ones. |
| POST | `admin/plans` | New plan: id (lowercase-with-dashes), name, description, `amountMinor` in kobo (≥ ₦100), days (1–730), `sortOrder`, `active`. |
| PATCH | `admin/plans/:id` | Edit a plan. Plans can be hidden, not deleted. |
| GET | `admin/students?q=&page=` | Search by name, email or student code. |
| GET | `admin/students/:id` | Profile, Premium, subscriptions, payments, audit log. |
| POST | `admin/students/:id/grant` | `{ days (1–366), note }`. Complimentary Premium, stacked like a payment. |
| GET | `admin/subscriptions?page=` | Newest first, with the student. |
| POST | `admin/subscriptions/:id/revoke` | `{ reason }`. Works once. |
| GET | `admin/payments?status=&page=` | Filter by status. |
| POST | `admin/payments/:id/refund` | `{ reason }`. Marks the payment refunded and ends the period it paid for. The money itself is refunded in the Paystack dashboard. |

Every grant, revoke, refund and plan change is written to the audit log with
the admin's id and the reason.

## Unchanged, kept for older app versions

`auth/student/email/register`, `auth/student/email/sign-in`,
`auth/student/phone/request`, `auth/student/phone/verify` and
`auth/dev-session` (development only) still work as before.
