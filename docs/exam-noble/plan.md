# Exam Noble — audit and implementation plan

Phase 1 of the Exam Noble upgrade (December 2026). The progress log is in
[progress.md](progress.md).

## 1. What exists today

| Area | Today | Notes |
| --- | --- | --- |
| Mobile app | Expo SDK 58, Expo Router, SQLite, TanStack Query, Redux session | Bundle id `ng.examprep.student`, scheme `exam-prep`. No app icon is set. |
| API | NestJS 11 + Prisma 7 on Postgres (Neon), Redis (Upstash), on Vercel | `/api/v1`, responses wrapped as `{ data }` or `{ error }`. |
| Admin + public site | Next.js app (`apps/admin`) on Vercel | Hosts the admin dashboard, `/pay` (Paystack checkout) and `/join` (invites). |
| Student sign-in | Email + password, and phone + code | **Development and demo only**: `developmentEnvironment()` refuses both on a production install. The phone code is returned in the response, not sent by SMS. No email verification or password reset. |
| Sessions | One JWT, 4 hours, no refresh | The app stores it in SecureStore. After 4 hours the student must sign in again. |
| Admin sign-in | Development token only (`ADMIN_OPEN_SIGN_IN`) | No admin accounts or passwords. |
| Payments | Paystack on `/pay`: student code → plan → Paystack → webhook | Signed webhook, idempotent by reference, period stacking, and a status page are already built. |
| Plans | Hard-coded in `apps/api/src/modules/billing/plans.ts` | Monthly ₦1,500 / 30 days and Exam season pass ₦4,000 / 90 days. |
| Entitlements | `GET subscriptions/me` → `premium`, `expiresAt`, `studentCode` | The app caches the answer for offline use and re-checks it. Gated: mocks, Progress, starting friend challenges, unlimited practice (free: 20 a day per subject). |
| Payment UI in app | None | Neutral "part of Premium" wording, with no prices or links (store policy). |
| Account deletion | None | Apple requires it in the app once accounts can be created (5.1.1(v)). |
| Email / SMS | No provider | Needed for verification, password reset and phone codes. |

### Brand references

The user-facing name "Exam Prep" appears in about 30 places, including the
mobile screens, `app.json`, admin titles, `/pay` and `/join` pages, the
Swagger title and the README.

The internal identifiers are deliberately **kept**, because changing them
would break installed apps, signed-in sessions or existing links:

- the `@exam-prep/*` package names
- the bundle id `ng.examprep.student`
- SecureStore keys
- Docker and database names
- the `exam-prep://` URL scheme

The app will also accept a new `examnoble://` scheme, and links will move to it.

## 2. Store policy findings (checked December 2026)

Exam Noble sells a digital subscription that is used inside the app. That
is the case both stores' billing rules cover.

**Apple (App Review Guideline 3.1.1, 3.1.3)**

- The **US storefront** may link to web checkout without an entitlement
  (since May 2025, following the Epic ruling).
- The **EU, Japan, South Korea and a few others** need the StoreKit External
  Purchase Link entitlement and pay a commission.
- **Every other storefront, Nigeria included**: buttons, links or calls to
  action that send people to buy outside the app are not allowed.
- The reader-app exception covers magazines, books, music and video, **not
  education**.
- The multiplatform exception (3.1.3(b)) lets a student *use* a plan bought
  on the web, but expects the purchase to also be offered in the app.
- Apple updated 3.1.1(a) on 16 October 2026; confirm with the current text
  before submitting.

**Google Play (Payments policy)**

- External links to web payments are allowed only through enrolled
  programmes: external offers in the EEA, billing choice in the UK and
  Australia, and external content links in the US.
- **Nigeria is not covered.** An app distributed there that sells digital
  access must not link users to a web payment.

**What this means for the requested design**

| Requested | Allowed for the Nigerian storefronts? | Plan |
| --- | --- | --- |
| No payment processing in the app | Yes | Already true; keep it. |
| Access-restricted screen with "Continue on Web" that opens checkout | **No** (both stores) | The restricted screen explains the feature needs Premium and offers "Check again". There's no link, price or purchase wording. The link-out button exists behind a per-platform, per-storefront switch, **off by default**, so it can be enabled where allowed (for example the US App Store). |
| Register on the website | Allowed, with care | The app's "Create account" opens the website's sign-up page in an in-app browser session. When opened from the app, that page shows **no pricing or payment wording**. |
| Sign in on the website, return to the app | Allowed | Uses the system authentication browser (ASWebAuthenticationSession / Custom Tabs) and an authorization code with PKCE. |
| Account deletion | Required by Apple | Added in the app (Profile → Delete account) and on the web. |
| Users who paid on the web use Premium in the app | Allowed | Already works through `subscriptions/me`. |

Apple may still question an iOS app with no in-app purchase that unlocks a
web subscription. The app must stay neutral to pass. If review objects, the
fallback is to add StoreKit in-app purchase for iOS alongside the web.

## 3. Target architecture

```
                ┌──────────── examnoble website (apps/admin, Next.js) ─────────────┐
 visitor ─────► │ /           landing: hero, features, how it works, pricing,     │
                │             download, FAQ, footer (privacy, terms, refunds)      │
                │ /register   create account   /sign-in   /account (plan, pay)   │
                │ /pay        checkout (existing, now tied to the signed-in user)  │
                │ /oauth/authorize  app sign-in hand-off (PKCE)                    │
                │ /admin/*    dashboard (moved under /admin, admin accounts only)  │
                └───────────────┬──────────────────────────────────────────────────┘
                                │ HTTPS, httpOnly cookie session (web)
                ┌───────────────▼──────────────────────────────────────────────────┐
                │ API (NestJS)                                                     │
                │ auth: accounts, password hashing (existing), email verification, │
                │       password reset, refresh tokens, authorization codes (PKCE) │
                │ billing: plans in the database, Paystack checkout + webhook,     │
                │          entitlements, admin grant/revoke with audit log         │
                └───────────────▲──────────────────────────────────────────────────┘
                                │ Bearer access token (15 min) + refresh token
                ┌───────────────┴──────────────────────────────────────────────────┐
                │ Mobile app: sign-in through the auth browser → code → tokens;    │
                │ entitlements refreshed on sign-in, resume, and feature access    │
                └──────────────────────────────────────────────────────────────────┘
```

### Authentication

- **Accounts**:
  - Accounts use email + password.
  - Passwords keep the existing scrypt hashing.
  - Email verification and password reset use one-time tokens; the server
    stores only a hash of each token.
  - Phone sign-in stays development-only until an SMS provider is chosen.
- **Web session**: an httpOnly, Secure, SameSite=Lax cookie that holds a
  refresh-token pair, managed by the Next.js server, so the browser never
  sees a token.
- **App sign-in (OAuth 2.0 authorization code + PKCE, RFC 7636)**:
  1. The app creates a `code_verifier` and opens
     `https://<site>/oauth/authorize?client_id=mobile&code_challenge=…&state=…&redirect_uri=examnoble://auth`
     in the auth browser.
  2. The student signs in or registers on the website.
  3. The site redirects to `examnoble://auth?code=…&state=…`. The code is
     single-use, lasts 60 seconds, is bound to the challenge, and is not
     itself a credential.
  4. The app checks `state` and sends `POST /auth/token` with the code and
     verifier. It gets back a 15-minute access token and a rotating refresh
     token, which it keeps in SecureStore.
  5. A cancelled or failed sign-in returns `error=…` and the app shows a
     clear message. Reusing a refresh token revokes the whole session
     family.
- **Admins**:
  - Real admin accounts (role `ADMIN`) sign in with email + password on the
    same site.
  - Admin pages and API routes check the role on the server.
  - Development sign-in stays available locally and on the demo.

### Plans, payments and entitlements

- **Plans** move from code to a `Plan` table, seeded with today's two plans
  under the same ids. Admins can create plans, set prices and durations,
  and switch them on or off. A payment stores its plan id and the amount it
  charged, so later price changes don't rewrite history.
- **Checkout** on `/pay`:
  - It uses the signed-in account.
  - The student-code flow stays, so a parent can still pay for a child
    without signing in.
- **Existing safeguards to keep**:
  - the Paystack webhook signature check
  - the idempotent reference
  - server-side verification of the charged amount
  - period stacking

  Pending, failed and abandoned payments are recorded and shown in admin.
- **Entitlements**:
  - `GET subscriptions/me` stays (backward compatible) and gains
    `features: { mocks, progress, unlimitedPractice, startChallenges }`.
  - `GET entitlements/:feature` checks one feature.
  - The app refreshes after sign-in, on resume (at most once every 5
    minutes), when a locked feature is opened, and from "Check again".
- **Admin**:
  - Students list with Premium status and expiry; payments list with
    filters for pending and failed.
  - Grant or revoke Premium. This needs a reason and writes an `AuditLog`
    row, a table that already exists.

### Database migrations (all additive)

1. `Plan` (id, name, description, days, amountMinor, currency, active,
   sortOrder). Seeded with `monthly` and `exam-season`.
2. `User.emailVerifiedAt`, `User.deletedAt`.
3. `AuthToken` (hashed one-time tokens for verify and reset, with type,
   expiry and used time).
4. `RefreshToken` (hash, family, user, expiry, revokedAt, replacedBy).
5. `AuthorizationCode` (hash, user, PKCE challenge, redirect, expiry,
   usedAt).
6. `Subscription.source` (`PAYSTACK` | `ADMIN_GRANT`), `grantedBy`,
   `revokedAt`, `revokedBy`, `note`.

No existing rows are changed or deleted. Accounts deleted by students are
anonymised and their sign-in data removed. Payment records are kept as
financial records.

## 4. Breaking changes and how they're handled

| Change | Effect | Mitigation |
| --- | --- | --- |
| Admin dashboard moves to `/admin` | Old bookmarks break | `/` redirected to `/admin` for signed-in admins; old paths redirect. |
| App sign-in moves to the website | Old app versions keep their email/phone screens | The old endpoints stay for the demo; production never had them. |
| 15-minute access tokens with refresh | Old app versions are signed out after 4 hours, as today | No change for them. |
| Plans from the database | `/payments/plans` keeps its shape | Same ids, same prices after the seed. |
| `examnoble://` scheme | Old `exam-prep://` links | Both schemes are registered. |

## 5. Things that need a decision or an account

1. **Store policy**: the link-out button stays off for Nigeria, as described
   in section 2.
2. **Email provider**: verification and password reset need one (Resend
   recommended) plus a sending domain.
3. **Domain**: the website's production address (for example
   `examnoble.com`). Until then it runs on the Vercel address.
4. **Brand assets**: a logo, app icon and favicon. Until supplied, a
   wordmark and monogram icon are made in code.
5. **Support details**: contact email, social links, company or legal name
   for the policies, and the refund policy terms.

## 6. Phases

1. Audit and plan (this document).
2. Branding: Exam Noble name, wordmark and monogram icon, app icon and
   splash, metadata, admin, README and docs.
3. Website:
   - landing page, with pricing loaded from the API and store links from
     the environment
   - legal pages
   - register, sign-in, verify email, reset password, account page
   - admin moved to `/admin` with real admin sign-in
4. Payments:
   - plans table
   - checkout for signed-in accounts
   - payments, subscriptions and grants in admin, with audit
   - entitlements endpoint
5. Mobile:
   - sign-in through the auth browser with PKCE and refresh tokens
   - "Create account" opens the website
   - native sign-up removed
   - access-restricted screens with "Check again" and the off-by-default
     link-out switch
   - entitlement refresh on resume
   - account deletion
6. Testing: the full journey in section 9 of the brief, plus the failure
   cases.
7. Production review: dead code, builds, docs (API, environment,
   deployment), testing report, open issues.
