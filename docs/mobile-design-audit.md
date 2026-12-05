# Mobile design audit and refinement plan

Audit of the Expo student app (`apps/mobile`) on 5 December 2026, run on an iPhone 17 Pro simulator (iOS 26.1). The plan below drives the refinement pass; [the final section](#outcome) records what changed.

## What the app is

| Area        | Implementation                                                                                                                                       |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework   | Expo SDK 58, React Native 0.88 (New Architecture), React 19.3, TypeScript                                                                            |
| Navigation  | Expo Router: a root `Stack` in `src/state/bootstrap.tsx` and five tabs in `app/(tabs)/_layout.tsx` (Home, Practice, Mock Exams, Challenges, Profile) |
| State       | Redux Toolkit for the session and selected exam (`src/state/session.ts`); TanStack Query for local and remote reads                                  |
| Persistence | `expo-sqlite` for practice sets, attempts, mocks, preferences and the sync outbox; `expo-secure-store` for the session                               |
| API         | `src/data/api.ts` calls the NestJS API through `EXPO_PUBLIC_API_URL` (auth, exam catalog, outbox sync)                                               |
| Auth        | Email, phone code and development token in `app/auth.tsx`; guest mode keeps everything on the device                                                 |
| Validation  | Shared Zod schemas from `@exam-prep/validation`                                                                                                      |
| Icons       | Ionicons through `src/ui/decorative-icon.tsx` (hidden from screen readers)                                                                           |
| Motion      | React Native `Animated`: launch splash, Home header collapse on scroll; both respect Reduce Motion                                                   |
| Theme       | Light only (`userInterfaceStyle: light`), green and gold palette in `src/ui/home-palette.ts`                                                         |

Journeys: launch → onboarding → guest or account → exam selection → Home. From Home: today's plan (practice set), Practice tab (sets, question packs, answer review), Mock Exams (timed attempt with confirmation and results), Challenges (weekly and friend previews, leaderboards), Profile (exam, progress, notifications, settings, subscription preview, sign out).

Known limits that the design must not hide: only Senior WAEC General Mathematics has content; the weekly challenge, friend challenge, leaderboards and subscription are labelled offline previews; Google sign-in has no provider.

## Strengths to keep

- Accessibility work is unusually thorough: roles, labels, live regions, `accessibilityState`, 44 pt targets, font-scale and narrow-width fallbacks, Reduce Motion handling.
- The green and gold identity, the Georgia display face and the overlapping hero card already give the app a recognisable voice that matches the brand reference.
- States are handled: loading, error with retry, empty and offline copy exist on most screens.

## Findings

### Critical

**C1. No shared design system; four button implementations and three option rows.** `Action` (`src/ui/page.tsx`), `StudyButton` (`src/ui/study.tsx`), `TimedButton` (`src/ui/timed-assessment.tsx`) and `Submit` (`app/auth.tsx`) each define their own height, radius, weight and pressed state. Answer options are built separately in `study.tsx` and `timed-assessment.tsx`. The code uses 21 font sizes, 24 border radii and 45 hex colours outside the palette. This is the root cause of most visual inconsistency, and every future screen will drift further. _Change:_ add one token module (colour, type, spacing, radius, elevation, motion) and one pressable primitive, then make the existing components read from them. Keep their names and props so no screen logic changes.

**C2. Tapping gives almost no feedback.** Every control only drops to 60–76% opacity on press. There is no scale or spring, and no haptics. Answer selection, submission and correct or incorrect results feel identical to tapping a label. For a study app whose core loop is "choose, submit, learn", this flattens the most important moments. _Change:_ a spring press-scale on all controls, selection haptics on answers and tabs, success and warning haptics on results, all respecting Reduce Motion.

**C3. The fallback screens use an older, unrelated style.** `Page`/`Action` (`src/ui/page.tsx`) still use `#245b47`, `#f6f7f3`, 8 pt radii and a 37 pt bold sans title. They are what a student sees when SQLite fails to open (`app/_layout.tsx`) or the workspace fails to load (`src/state/bootstrap.tsx`), at a moment that already feels broken. The root stack's `headerTintColor` is the same off-palette `#245b47`. _Change:_ rebuild `Page` on the tokens with the brand hero, and point the stack tint at the palette.

### High

**H1. Inconsistent screen headers.** Feature screens use the green serif hero (`FeaturePage`), study screens use a 32 pt heavy sans title on a native header (`StudyPage`), and timed screens use a third card-style hero. Moving from Home to Practice to Mock Exams changes the type system on each step. _Change:_ align `StudyPage` and the timed hero to the same display type and spacing as `FeaturePage`.

**H2. Typography hierarchy is flat and over-weighted.** Nearly every label is weight 800, so headings, card titles, buttons and metadata compete equally. Body copy alternates between 13, 14 and 15 pt. _Change:_ a named scale (display, title, headline, body, callout, footnote, caption) with 700 for headings, 600 for labels and 400 for body.

**H3. Home progress bar is either empty or full.** The study plan only knows ready, in progress or complete, so the bar sits empty while the copy says "Pick up where you left off". It reads as broken. _Change:_ replace it with a three-step status indicator that shows exactly what is known, animated on change.

**H4. Card overuse and border noise.** Most content sits in a bordered white card, including single rows and section headings inside cards. On Profile and Settings this creates a stack of nearly identical boxes. _Change:_ group related rows into one inset list surface, drop borders where a surface contrast already separates content, and reserve elevation for the primary card on each screen.

### Medium

**M1. Home hero spends a third of the screen on a greeting.** The plan and quick actions start below the fold on a 6.3" phone. _Change:_ tighten hero padding and title size, so the selected exam, plan and streak fit without scrolling. Keep the avatar.

**M2. Secondary actions are styled as filled pills.** "View progress" on Home is a half-width tinted block that looks like a second primary button. _Change:_ a plain inline link row.

**M3. Answer feedback appears instantly with no transition.** The correct and incorrect panels pop in. _Change:_ a short fade-and-rise entrance with a success or warning haptic.

**M4. Tab bar is visually heavy and silent.** It has a bordered white bar, 11 pt labels and no feedback. _Change:_ a hairline border, a selected indicator, and a selection haptic on tab press.

**M5. Status badges and chips are ad hoc.** "Complete", "Selected exam", preview labels and unread counts each style a `Text` differently. _Change:_ one badge style in two tones.

### Low

- **L1.** The unread badge on Home uses a 10 pt font; raise it to the caption size.
- **L2.** Mixed `'→'` arrow and chevron affordances for the same "go to" meaning; use a chevron for navigation and an arrow only for "start".
- **L3.** The light theme is forced. Dark mode is out of scope for this pass (see future work); colours now come from tokens, so it can be added later in one place.

## Visual direction

Keep the existing identity, refined rather than replaced. The audience is Nigerian secondary-school students preparing for high-stakes exams. The app should feel calm, trustworthy and encouraging, like a good teacher's notebook rather than a game.

- **Colour.** Forest green brand surfaces, gold reserved for achievement and call-outs (streak, challenge, highlights), a warm off-white canvas. Semantic success, warning and danger colours come from the same family.
- **Type.** Georgia serif for screen titles and big numbers only: it is the brand voice. The system font for everything else, on a strict scale with lighter weights.
- **Shape.** Three radii: 10 for controls inside cards, 16 for controls and cards, 24 for hero surfaces.
- **Depth.** Flat surfaces separated by tone. One soft shadow for the primary card per screen.
- **Motion.** Quick and physical: 120–220 ms, springs for touch, a fade-and-rise for content that appears as a result of an action. Never motion for its own sake, and nothing when Reduce Motion is on.

## Implementation plan

1. Tokens and primitives: `src/ui/theme.ts`, `src/ui/motion.ts` (Reduce Motion hook, haptics, entrance animation) and `src/ui/pressable-scale.tsx`.
2. Rebuild the shared components on them, keeping their APIs: `StudyButton`, `TimedButton`, `Action`, `FeatureRow`, `FeatureCard`, `FeaturePage`, `StudyPage`, `AnswerOptions`, `AnswerFeedback`, auth controls.
3. Screen passes: Home, tabs, Practice, Mock Exams, Challenges, Profile, Settings, auth and onboarding, the fallback pages.
4. Motion: press springs, tab and answer haptics, feedback entrances, the Home plan indicator.
5. QA on the simulator: every tab and stack screen, a practice answer, the mock confirmation, auth forms with the keyboard, large text, narrow width; unit tests, typecheck and lint.

Business logic, data access, API calls and navigation structure are out of scope and stay unchanged.

## Outcome

What shipped in this pass, mapped to the findings above. No API contract, data access, state shape or route changed. The one new dependency is `expo-haptics` (first-party Expo; tactile confirmation is a core part of the answer and timer feedback and cannot be built without it).

| Finding                 | Change                                                                                                                                                                                                                                                                                                                                                                                                    | Where                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| C1 no design system     | Tokens for colour roles, an 11-step type scale, 4-point spacing, three radii, one elevation and a 48 pt touch target. Every screen imports `color` from `theme.ts` (a superset of `homePalette`, so values are unchanged). One `Button` with primary, secondary and quiet variants replaces the four button implementations; `StudyButton`, `TimedButton`, `Action` and auth `Submit` now delegate to it. | `src/ui/theme.ts`, `src/ui/button.tsx`, all screens           |
| C2 no press feedback    | `PressableScale`: spring press-scale with a dimming fallback under Reduce Motion, and opt-in selection or tap haptics. Used for every tappable card, row, chip, tab, option and back button. Haptics on tab change, answer selection, primary actions, correct or incorrect feedback, the final minute of a timed mock and mock results.                                                                  | `src/ui/pressable-scale.tsx`, `src/ui/motion.ts`              |
| C3 off-palette fallback | The pre-router fallback page now uses the brand surface, mark and serif title; the root stack header and content background come from tokens.                                                                                                                                                                                                                                                             | `src/ui/page.tsx`, `src/state/bootstrap.tsx`                  |
| H1 inconsistent headers | `FeaturePage`, `StudyPage` and auth share the same overline, serif title and back control.                                                                                                                                                                                                                                                                                                                | `src/ui/feature-page.tsx`, `src/ui/study.tsx`, `app/auth.tsx` |
| H2 flat type            | Serif only for titles. Numbers (scores, timers, streaks, prices, ranks) use one bold, tabular `figure` style in the system font, because iOS Georgia only has old-style figures (a zero read as the letter o). Body weights lowered from 800 to 500–700.                                                                                                                                                  | all screens                                                   |
| H3 binary progress bar  | `PlanSteps` shows Ready, In progress and Done as three segments, with an accessible progress value.                                                                                                                                                                                                                                                                                                       | `app/(tabs)/home.tsx`                                         |
| H4 card overuse         | `FeatureGroup` puts related rows on one surface with hairline dividers (Profile, Settings).                                                                                                                                                                                                                                                                                                               | `src/ui/feature-page.tsx`                                     |
| M1–M5                   | Smaller Home hero, full-width "View progress" row, entrance animation for answer feedback and confirmation cards, tab bar with an active indicator and filled icons, unified status text.                                                                                                                                                                                                                 | Home, study, timed assessment, tabs                           |
| L1–L2                   | Badge text at caption size; chevrons for navigation.                                                                                                                                                                                                                                                                                                                                                      | Home, auth                                                    |
| L3                      | Still out of scope. Because colours are now roles in one file, dark mode is a single follow-up change.                                                                                                                                                                                                                                                                                                    |                                                               |

### Verification

- Unit tests (34), `tsc --noEmit`, ESLint (zero warnings) and Prettier pass.
- Checked on an iOS 26.1 simulator (iPhone, 402 × 874 pt) in a Release build: Home, Practice (answer, check, correct and incorrect feedback), Mock Exams (timed mock, question chips, submit confirmation, results), Challenges, Leaderboards (tab switch), Weekly Challenge, Profile, Settings, and auth (method list, email form focus and typing). Home was also checked at the Accessibility Large text size.
- Fixed after on-device review: the tab indicator sat above the tab bar's top border; the decorative hero arc crossed subtitles on Challenges, Profile, Settings, Leaderboards and auth; old-style serif digits on ranks, timers and streaks.
- Not covered on device: Android, notifications, progress, exam selection, subscription, friend challenge, study plan and onboarding (all typecheck and use the same shared components), and Reduce Motion (code path uses opacity in place of scale).
