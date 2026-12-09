# Open issues — 6 December 2026

## Before launch (blocking)

1. **Admin security release.** The migration
   `20261211000000_admin_security` is applied to production. Deploy, then
   **immediately** open `/admin/setup` and create the owner (whoever
   finishes it first becomes owner). Add `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and the Google
   redirect URI to enable Google (`deployment.md` §4–4a). Demo mode is already
   off.
2. **Test the app on a device.** Sign-in through the website, renewal,
   sign-out, delete account and Premium unlocking have only been unit-tested.
   Needs a new native build (`expo run:ios` / EAS).
3. **Email.** Add `RESEND_API_KEY` and a verified sending domain; without it
   production sends no confirmation or password-reset emails.
4. **Production variables.** `WEBSITE_URL` on the API, `API_INTERNAL_URL` /
   `API_PUBLIC_URL` on the website, `EXPO_PUBLIC_WEBSITE_URL` in EAS, real
   `COMPANY_LEGAL_NAME`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`.
5. **Legal text.** The privacy policy, terms and refund policy are written
   for this product but have not been reviewed by a lawyer (NDPA 2023 for
   Nigerian users, minors' data, consumer refund rules).
6. **Paystack.** Rotate the test secret key; set the webhook URL for test and
   live; switch to `sk_live_…` only after item 1.
7. **Deploy the admin security changes.** The Exam Noble upgrade is merged
   and deployed; the owner / two-factor / Google work is not yet (see item 1).

## Store review

8. **Apple may ask for in-app purchase** (3.1.3(b)). The app is neutral, but
   if review rejects it, add StoreKit purchase for iOS that grants the same
   Premium (`store-policy.md`). Give the reviewer an account with Premium.
9. Play Console: add the account-deletion URL and fill in the data-safety
   form.

## Known limits (not blocking)

10. Revoking one Premium period doesn't shorten periods stacked after it;
    revoke each one to remove Premium fully.
11. Refunding in the admin only records the refund and ends that period; the
    money is refunded in the Paystack dashboard.
12. Plan changes are in the audit log, but there's no plan-history screen.
13. Students on app versions before this release are signed out once and must
    sign in through the website.
14. ~~Admin loading placeholder said "Loading overview" on every page.~~ Fixed 9 December.
15. Only Senior WAEC General Mathematics has questions; the website says the
    other exams are coming.
16. When the real domain is ready, change `WEBSITE_URL`,
    `EXPO_PUBLIC_WEBSITE_URL` (new app build), `MAIL_FROM` and the Resend
    domain together, and keep the Vercel address serving for older builds.
17. A student who registered with Google has no password, so can't sign in
    to the app (Google is hidden there for Apple 4.8). The sign-in page in the
    app says to use "Forgot your password" to add one. Adding Sign in with
    Apple would let Google show in the app too.
18. A development placeholder admin (`admin@exam-prep.invalid`, no password)
    may exist; it can't sign in and doesn't count as an admin for setup. The
    owner can remove it from **Admins and security**.
19. The "one owner" rule is a partial unique index written by hand in the
    migration; Prisma can't express it, so `prisma migrate diff` will show it
    as drift. Keep it.
20. Older app builds send only `{ password }` to delete an account — still
    fine, since those accounts have passwords. Builds from this release also
    send `confirm`.
21. ~~Weekly quizzes had no questions and the app didn't read them.~~ Fixed
    9 December: the admin picks questions and the app runs the quiz (needs a
    new app build and the `20261212000000_weekly_quiz_questions` migration).
    Still: only Senior WAEC can have a weekly quiz (the other exams have no
    bank questions). After a quiz closes, students see only their own result
    for the most recent quiz, not older ones.
22. ~~No public leaderboard in the app.~~ Built 9 December: students appear
    by default (owner's decision) under a public name they choose, or
    "Student" and a code, and can hide. Needs the
    `20261213000000_public_leaderboard` migration and a new app build. There
    is no word filter on public names; admins reset rude ones. The account
    name (shown to friends in friend challenges) still can't be changed by
    the student.
23. Admin messages appear in the app's Notifications screen only (not phone
    push notifications), and only on builds from this release onwards.
24. Reports can't include practice or mocks done on phones: those results
    stay on the phone and aren't synced.
