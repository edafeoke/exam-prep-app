# Store policy review (Phase 7)

The rules found in Phase 1 are in `plan.md` §2. This page checks the
finished build against them. Re-read Apple's App Review Guidelines 3.1.1 and
3.1.3, and Google Play's Payments policy, just before submitting: both changed
during 2025–2026.

## Apple App Store

| Rule | What the app does | Status |
| --- | --- | --- |
| 3.1.1 — digital content unlocked in the app must use in-app purchase, and the app may not steer users to other ways of paying (outside the US storefront) | No prices, plan names for sale, purchase buttons or payment links anywhere in the default build. Locked screens say the feature is part of Premium and offer **Check again**. | Meets the rule |
| 3.1.1 — link-out button | Built, but only shown when `EXPO_PUBLIC_EXTERNAL_PURCHASE_LINK=on`. Default and `.env.example`: `off`. | Off — keep off for Nigeria |
| 3.1.3(b) multiplatform — may use what was bought on the web | Premium bought on the website unlocks in the app through `subscriptions/me`. | Allowed, **but** see risk below |
| 4.8 / 5.1.1 sign-in | Email and password on our own website in the system sign-in browser (ASWebAuthenticationSession). No third-party social sign-in, so Sign in with Apple isn't required. | Meets the rule |
| 5.1.1(v) account deletion | Profile → **Delete account** in the app, and on the website. Deletes the account and its data, ends every sign-in, and clears it from the phone. | Meets the rule |
| Registration opened from the app | `/register` and `/sign-in` with an app `next` hide the link to the marketing pages; no pricing on those pages. | Meets the rule |
| Guest use | **Continue as guest** still works without an account. | Helps review |

**Risk — medium.** 3.1.3(b) expects that what is sold on the web is *also*
offered as an in-app purchase. Exam Noble sells only on the web. Many apps
pass review this way when the app stays neutral, but a reviewer may reject it
under 3.1.1. If that happens, the fallback is StoreKit in-app purchase for
iOS, granting the same Premium through the API, without removing web
payments. Prepare the review notes: "Premium is sold on our website for
students and parents; the app has no purchase flow and no links to it.
Demo account: …" and give the reviewer a test account that already has
Premium (grant it in the admin).

## Google Play

| Rule | What the app does | Status |
| --- | --- | --- |
| Payments policy — digital goods sold in the app use Play Billing; no links or calls to action to pay elsewhere (Nigeria isn't in any external-offers programme) | Same neutral screens; link-out off. | Meets the rule |
| Consumption of content bought elsewhere | Allowed when the app has no purchase flow and doesn't steer. | Meets the rule |
| Account deletion (in the app and a web link) | In the app, and `<WEBSITE_URL>/account` → Delete account. Put that URL in the Play Console data-safety form. | Meets the rule — add the URL in the console |
| Data safety form | Collects name, email, exam, study progress; payments handled by Paystack on the web. | Fill in before release |

## Website

Not subject to store rules. It shows pricing, takes Paystack payments, and
has the privacy policy, terms and refund policy. Get those three pages
reviewed by a lawyer before launch (see `open-issues.md`).
