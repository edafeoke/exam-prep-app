# Open issues — 10 December 2026

## Before launch (blocking)

1. **Admin security release.** Deployed; `/admin/setup` is closed, so an
   owner exists (check it's you under **Admins and security**). Add `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and the Google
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
7. **Phone notifications.** Admin messages are pushed through Expo, but the
   app only gets a push token once it has an Expo project: run `eas init`
   in `apps/mobile` (adds the project id to `app.json`), add the Apple push
   key with `eas credentials` and the Firebase (FCM v1) key for Android,
   then make a new build. Until then messages still arrive in
   Notifications. Optional: `EXPO_ACCESS_TOKEN` on the API if "enhanced push
   security" is turned on in Expo.

## Store review

8. **Apple may ask for in-app purchase** (3.1.3(b)). The app is neutral, but
   if review rejects it, add StoreKit purchase for iOS that grants the same
   Premium (`store-policy.md`). Give the reviewer an account with Premium.
9. Play Console: add the account-deletion URL and fill in the data-safety
   form.

## Known limits (not blocking)

10. ~~Revoking one Premium period didn't shorten periods stacked after it.~~
    Fixed 10 December: later periods move earlier by the time removed.
11. ~~Refunds were only recorded.~~ Fixed 10 December: **Refund** sends the
    full amount back through Paystack, then ends the period. Full refunds
    only (partial ones in the Paystack dashboard). If Paystack later fails a
    queued refund, the admin still shows it refunded; check Paystack's
    Refunds page.
12. ~~No plan-history screen.~~ Fixed 10 December: **Plans and prices**
    shows the last 100 changes.
13. Students on app versions before this release are signed out once and must
    sign in through the website.
14. ~~Admin loading placeholder said "Loading overview" on every page.~~ Fixed 9 December.
15. Each exam has Mathematics only, with few questions. The app bundles
    maths practice sets and a mock for Common Entrance, Junior WAEC and
    Senior WAEC (about 30, 30 and 11 practice questions). The server's
    question bank has Senior WAEC questions only, so weekly quizzes can only
    run for Senior WAEC. Other subjects don't exist yet; the owner supplies
    the questions.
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
    bank questions). Since 10 December students see all their past quiz
    results (the latest 20), with answers and solutions.
22. ~~No public leaderboard in the app.~~ Built 9 December: students appear
    by default (owner's decision) under a public name they choose, or
    "Student" and a code, and can hide. The
    migration is applied and the server is live; needs a new app build. There
    is a basic word filter on public names (rude words, "admin" and the
    like); admins reset anything it misses. Friend challenges now show the
    public name too, so the account name is no longer shown to other
    students.
23. ~~Admin messages weren't phone notifications.~~ Built 10 December; needs
    item 7 and a new build. Students who allowed notifications are
    registered automatically; others see "Turn on notifications" in
    Notifications.
24. ~~Practice and mocks done on phones weren't synced.~~ Since 10 December
    signed-in students' finished practice sets and mocks are sent when the
    phone is online, and Reports counts them. Guests' results, and anything
    done before the new build, stay on the phone.
