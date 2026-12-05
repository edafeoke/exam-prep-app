# Local development on macOS

Start Docker Desktop. Install Node.js 24.12 or a newer 24.x version and pnpm 10.25.0. If you already have Node but do not have pnpm, run `corepack enable` and `corepack prepare pnpm@10.25.0 --activate`. Run the commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm setup:env
docker compose up -d
docker compose ps -a
pnpm db:deploy
```

Wait for PostgreSQL, Redis and MinIO to report healthy. The `minio-init` container should exit successfully after preparing the private bucket. The default image builds from pinned community MinIO and client source. The first build downloads Go modules. If an existing image with the `minio`, `mc` and `curl` executables is already available locally, set `MINIO_IMAGE` in `.env` to its image tag before starting. Use deployments with a reviewed storage image or a maintained S3-compatible endpoint.

Run `pnpm dev:api`, `pnpm dev:worker`, `pnpm dev:admin` and `pnpm dev:mobile` in separate terminals. Browse [admin](http://127.0.0.1:4300) and [Swagger](http://127.0.0.1:4000/api/docs). The health endpoint is [here](http://127.0.0.1:4000/api/v1/health). MinIO's [console](http://127.0.0.1:59001) uses the local `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD`. A repository default binds Postgres, Redis and MinIO to loopback.

## Required values

`pnpm setup:env` creates `.env` and `apps/mobile/.env.local` with owner-only permissions. It preserves existing files. Update both ends of a setting when changing ports.

| Used by                  | Values                                                                                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API and worker           | `APP_ENV`, `API_HOST`, `API_PORT`, `ADMIN_URL`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`                                                                                                                  |
| API storage              | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_FORCE_PATH_STYLE` with optional `S3_SIGNING_ENDPOINT`                                                                       |
| Docker                   | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `MINIO_IMAGE`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`. The `*_HOST_PORT` values and `MINIO_CONSOLE_PORT` override published ports |
| Admin                    | `APP_ENV`, `PORT`, `API_INTERNAL_URL`                                                                                                                                                                      |
| Expo                     | `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local`                                                                                                                                                          |
| Local sign-in            | `DEV_AUTH_ENABLED=true` and a generated `DEV_AUTH_TOKEN`                                                                                                                                                   |
| Future provider adapters | The Google, OTP, Paystack, AI, push and email fields are optional placeholders                                                                                                                             |

Development authentication creates two local roles on demand and issues a four-hour token. The admin uses an HTTP-only cookie and Expo uses SecureStore. Users and events created through this mechanism are development data. Production validates that development authentication is disabled.

## Expo on a phone or simulator

On Android, use a compatible Expo Go or a local development build. On macOS, the SDK-matched Expo Go app for an iOS simulator can be installed without cloud builds. [Expo Go downloads](https://expo.dev/go)

- For the iOS simulator on the same Mac, use `EXPO_PUBLIC_API_URL=http://127.0.0.1:4000/api/v1`.
- For the standard Android emulator on the same Mac, use `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/api/v1`.
- For a physical phone, connect it to the Mac's Wi-Fi. Get the Mac LAN address with `ipconfig getifaddr en0` or find it under macOS Network settings. Put `EXPO_PUBLIC_API_URL=http://MAC_LAN_IP:4000/api/v1` in `apps/mobile/.env.local` and restart Metro. The API binds to `0.0.0.0` in local development. Allow incoming connections on 4000 and 8088 if prompted, then scan the Expo QR code.

Open the health URL from the device browser first if the app cannot connect. In the app, choose an exam. Confirm the live exam catalog opens and the selected exam appears on Home. Relaunch to check the selection persists. With a development student session, choosing an exam records a durable event. Pending events retry when the app resumes and periodically while it is open.

For a standalone cold-launch check, run `pnpm --filter @exam-prep/mobile exec expo run:ios --configuration Release` or `pnpm --filter @exam-prep/mobile exec expo run:android --variant release` on a test device. Stop Metro and the NestJS API, disconnect the device from the network, and force-close and reopen the app. A first-time guest can select Senior WAEC and open the bundled General Mathematics material. A returning guest should be able to resume saved work. Android native builds require Android SDK Platform 37 and Build Tools 37.0.0.

The pinned Expo Modules JSI patch lets Swift compile the SDK 58 framework on affected Xcode versions. If the iOS project is already generated, run `pod install` from `apps/mobile/ios` after installing the patched dependency. Recheck the patch when upgrading Expo. [Upstream compiler fix](https://github.com/expo/expo/pull/54073)

## Mobile launch and sign-in

The green-and-gold launch animation runs while the app restores its local session and selected exam. Reduce Motion skips the animation. Onboarding lets a first-time user open sign-in or use **Continue as guest** and choose an exam. Returning users with a selected exam go straight to Home. Guests can also open sign-in from **Profile**.

For local email and phone testing, run `pnpm infra:up` and `pnpm dev:api`, set the Expo API URL as described above, and use the local development API with `DEV_AUTH_ENABLED=true`. The email form supports creating and signing into a student account using test credentials. The phone form accepts a Nigerian mobile number or an international number with its dialling code. It displays a development-only verification code in the app. The code expires after five minutes and can be used once. Google displays its provider availability screen. The development token flow remains available in development builds.

Guest and account progress stay under their own local profiles. Email and phone test endpoints are available only with development authentication enabled. Redis is required for account requests and one-time codes. Expo Go can preview the in-app animation, while the native launch background can be checked in a standalone app build.

## Exam dates and notification inbox

The selected exam card reads `confirmedStartDate` from `GET /api/v1/exams`. Run the database migrations before starting the updated API. In Prisma Studio, set `ExamCategory.confirmedStartDate` only when there is a confirmed start date that applies to that exam category. Leave it blank until confirmation, and clear it if the date is withdrawn. Dates are calendar days without a time, and Home updates the count at Lagos midnight. The last fetched catalog is cached on the device for offline use.

Select **Senior WAEC** and open Home to prepare today’s General Mathematics study plan. The **Notifications** bell shows an unread reminder when there is an unfinished plan. Open the plan from the inbox or mark the reminder as read. In **Profile → Settings**, turn off **Study reminders** to pause new entries, or turn off **Home animations** for a static scroll header. These settings apply to the current profile and work offline. Reminders appear in the app’s inbox.

## Offline practice

Select **Senior WAEC**, open **Practice**, and choose a General Mathematics topic. The two bundled sets contain original exercises and step-by-step explanations. An unfinished set resumes from its last saved answer. Home credits one streak day per Lagos calendar day with a completed set. Practice history is stored on the device under the current guest or student profile.

## Today’s Study Plan

Select **Senior WAEC** and open Home. The study plan recommends one saved General Mathematics set per Lagos calendar day. It prioritises an unfinished set, a topic below 70% practice accuracy, and then an untried topic. When every topic has been tried, it can recommend another set for review.

Tap **Start set** or **Resume set** on Home to open the recommendation directly. Only finishing that set on the plan’s Lagos day completes the goal. The plan and answers are saved on the device, and Home refreshes at midnight in Lagos or the next time it comes into view. If a question pack retires an unstarted recommendation, Home chooses an available set.

## Offline mock exam

Select **Senior WAEC** and open **Mock Exams** to start the eight-question, 12-minute General Mathematics mock. The questions are original exercises. Tap a numbered question to skip or return to it. Each answer change is saved to SQLite on the device. **Save and exit** returns to the mock menu. **Resume mock** reopens the saved answers and deadline. The timer follows the device clock and keeps running while the app is closed.

Submit the mock or let the timer expire to see the score and worked solutions for all questions, including skipped questions. If the deadline passes while the app is closed, the app scores the saved answers when it reads the attempt again. Home shows the latest completed score on the **Mock Exams** card for the current profile.

## Offline Weekly Challenge preview

From Home, tap **Weekly challenge**, then **Preview weekly challenge**. **Scheduled** shows a sample opening window in West Africa Time. **Open** has the rules and a three-question, 20-minute Senior WAEC General Mathematics set. Use **Save and exit** and **Resume preview** to check the saved answers and deadline. **Completed** shows the student’s result after submission or an example result before their first completed run.

The preview runs in airplane mode and stores the latest attempt per local profile. Starting a new preview replaces that profile’s previous preview. Practice progress, mock results, streaks, and leaderboards have their own data.

From a Weekly Challenge result, select **View rankings** to open the Nationwide sample standings. Switch the tabs to see the Friends examples. From **Challenges**, select **Preview friend challenge** to practise creating an invite. Choose a sample friend, select **Send sample invite**, then **Simulate acceptance**. The preview saves each submitted answer and resumes from the next question when reopened. The result links to the Friends sample standings, with the student’s own result kept on the device.

## Progress and mistake review

With **Senior WAEC** selected, tap **View progress** on Home. Topic accuracy uses all completed General Mathematics Practice sets, and the five latest mock results show their original scores. The mistake list includes incorrect Practice answers and incorrect or skipped Mock questions.

Tap **Retry mistakes** to work through up to ten saved questions, with a worked solution after each answer. A correct retry clears that question from the list on this device. A later miss can bring it back. Retries are saved separately from the attempt scores and do not count toward the daily Practice goal or streak.

## Offline answer review

Select **Explain this answer** after checking an answer in Practice or Mistake Review, or under any question in a completed Mock Exam. The review opens the question, correct answer and worked steps from the saved attempt. Skipped mock questions also have explanations. Close the review to return to the same question or result.

The **AI tutor preview** uses excerpts from the saved solution for its suggested follow-ups. A typed follow-up shows a local draft and the tutor’s availability message. Drafts last while the preview is open.

## Subscription preview

Open **Profile → Subscription** to see Free and the Weekly, Monthly and Exam Season Premium previews. Premium prices are examples in naira. Tap **Preview upgrade** on a plan to review its sample total and access period, then tap **Simulate upgrade** to see the completed state. **View subscription status** returns to the plan list. The simulated status is stored in SQLite for the current guest or student profile. **Reset upgrade preview** clears that profile’s simulation. The preview runs offline and carries no payment or access changes.

## Publishing an offline question pack

Apply the database migrations with `pnpm db:deploy` and start the API and admin development processes. Sign in to the admin dashboard and open **Questions**. Add original Senior WAEC General Mathematics questions with a topic, four options, the correct option and two to six worked steps. Choose whether each question belongs in Practice or Mock Exams. Save each draft, verify the answer and worked steps, and select **Mark reviewed**. Editing a reviewed question requires another review.

Select **Publish offline pack** after every question is reviewed. The dashboard shows the live version. In Expo, select **Senior WAEC**, then tap **Download question pack** in **Practice** or **Mock Exams** while connected to the API. Once the version is saved, open its Practice topic or start a new mock. The questions and worked solutions are available offline. A practice-only pack keeps the bundled mock available, and a mock-only pack keeps the bundled Practice sets available.

Publish another version after reviewing changes, then tap **Check for updates** on mobile. An open attempt keeps its questions, solutions and deadline. Earlier practice sets with saved progress remain available for resuming or review. The development admin account can perform both editing and review.

## Everyday commands

`pnpm db:migrate` creates a migration when the schema changes. `pnpm db:studio` starts Prisma Studio. `pnpm test`, `pnpm test:integration`, `pnpm jobs:smoke`, `pnpm lint` and `pnpm build` verify the foundation.

Use `pnpm infra:down` to stop services and keep their data. **Destructive reset** requires `pnpm infra:reset:data --delete-local-data` and removes this development project's database, Redis and MinIO volumes.
