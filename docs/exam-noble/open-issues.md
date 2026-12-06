# Open issues — 6 December 2026

## Before launch (blocking)

1. **Vercel runs in demo mode.** Development sign-in is on; the admin can now
   grant Premium and mark refunds. Switch both projects to production
   settings (`deployment.md` §1) and create the real admin.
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
7. **Deploy this branch.** It is committed locally but not pushed or
   deployed. The production database already has the migrations.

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
14. The admin loading placeholder is labelled "Loading overview" for screen readers on every admin page (`dashboard-data.tsx`).
15. Only Senior WAEC General Mathematics has questions; the website says the
    other exams are coming.
16. When the real domain is ready, change `WEBSITE_URL`,
    `EXPO_PUBLIC_WEBSITE_URL` (new app build), `MAIL_FROM` and the Resend
    domain together, and keep the Vercel address serving for older builds.
