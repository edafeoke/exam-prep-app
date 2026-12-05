# Hosted client demo on Vercel

This guide runs a **client demo** on free hosted services: the API and admin on Vercel, PostgreSQL and file storage on Neon, and Redis on Upstash. It keeps the development sign-in mechanism, so treat the demo as test-only: share the token only with the client and do not put real student data in it. For launch, use the [VPS deployment](deployment.md) with real sign-in.

`DEMO_DEPLOYMENT=true` is what allows development sign-in on a host that always runs with `NODE_ENV=production`. The API refuses to start if it is combined with `APP_ENV=production`. Never set it on a production installation.

The BullMQ worker is not deployed. It only runs the smoke job today, and an idle BullMQ worker would use up Upstash's free command allowance.

Vercel's free Hobby plan is for non-commercial use. A short client demo is a grey area; move to Vercel Pro, or the client's own account, before real users rely on it.

## 1. Create the services

| Service                        | What to create                                                                                             | Values you need                                                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [Neon](https://neon.com)       | A project in `aws-eu-central-1` (Object Storage is only offered in some regions; this is the European one) | The **pooled** connection string (host contains `-pooler`) for the API, and the **direct** connection string for migrations |
| Neon Object Storage            | A private bucket named `exam-prep-uploads` on the project's `main` branch                                  | The branch's S3 endpoint, access key ID, secret access key and region                                                       |
| [Upstash](https://upstash.com) | A Redis database                                                                                           | The `rediss://default:…@…upstash.io:6379` URL                                                                               |

Create the bucket and fetch its credentials with the Neon CLI. Run `env pull` in an empty folder outside the repository, because it writes a `.env.local` file that also holds the database URLs:

```sh
npx neonctl bucket create exam-prep-uploads --project-id <PROJECT_ID>
mkdir -p /tmp/neon-env && cd /tmp/neon-env
npx neonctl env pull --project-id <PROJECT_ID>
```

The storage values are `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_REGION`. Delete the folder once they are in Vercel.

Generate two secrets on your Mac and keep them private:

```sh
openssl rand -hex 32   # JWT_SECRET
openssl rand -hex 32   # DEV_AUTH_TOKEN
```

## 2. Apply the database migrations

Run this from the repository root with Neon's **direct** connection string:

```sh
DATABASE_URL='postgresql://…direct…' pnpm --filter @exam-prep/api exec prisma migrate deploy
```

Check that the `Datasource` line in the output names the Neon host, not `127.0.0.1`. The migrations create the three exam categories and the Senior WAEC General Mathematics subject.

## 3. Create the Vercel projects

Create two Vercel projects from the same repository. The easiest route is to push the repository to a private GitHub repository and import it twice at [vercel.com/new](https://vercel.com/new). Each project's settings come from the `vercel.json` in its folder. They install only the packages that project needs and build the shared packages first.

| Project           | Root Directory | Notes                                    |
| ----------------- | -------------- | ---------------------------------------- |
| `exam-prep-api`   | `apps/api`     | Vercel detects NestJS from `src/main.ts` |
| `exam-prep-admin` | `apps/admin`   | Next.js                                  |

Set these environment variables in each project before the first deployment.

**exam-prep-api**

| Variable                          | Value                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `APP_ENV`                         | `development`                                                                                          |
| `DEMO_DEPLOYMENT`                 | `true`                                                                                                 |
| `DEV_AUTH_ENABLED`                | `true`                                                                                                 |
| `DEV_AUTH_TOKEN`                  | Your generated token                                                                                   |
| `JWT_SECRET`                      | Your generated secret                                                                                  |
| `API_HOST`                        | `0.0.0.0`                                                                                              |
| `ADMIN_URL`                       | The admin project's URL. Use `https://example.com` until the admin exists, then update it and redeploy |
| `DATABASE_URL`                    | Neon **pooled** connection string                                                                      |
| `REDIS_URL`                       | Upstash `rediss://` URL                                                                                |
| `S3_ENDPOINT`                     | Neon's `AWS_ENDPOINT_URL_S3`                                                                           |
| `S3_REGION`                       | Neon's `AWS_REGION` (`eu-central-1`)                                                                   |
| `S3_BUCKET`                       | `exam-prep-uploads`                                                                                    |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Neon's `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`                                                   |
| `S3_FORCE_PATH_STYLE`             | `true`                                                                                                 |
| `ENABLE_EXPERIMENTAL_COREPACK`    | `1` (uses the repository's pinned pnpm 10.25)                                                          |

**exam-prep-admin**

| Variable                       | Value                                     |
| ------------------------------ | ----------------------------------------- |
| `APP_ENV`                      | `development`                             |
| `DEMO_DEPLOYMENT`              | `true`                                    |
| `API_INTERNAL_URL`             | `https://<api-project>.vercel.app/api/v1` |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`                                       |

Both projects use Node.js 24 through the `engines` field in their `package.json`.

### Deploying with the CLI instead of GitHub

Run deployments from the **repository root** so the shared packages are uploaded. `.vercelignore` keeps `.env` files, local backups, native builds and `node_modules` out of the upload. Set each project's Root Directory in its Vercel settings, then deploy each project by its IDs from **Project Settings → General**:

```sh
VERCEL_ORG_ID=team_… VERCEL_PROJECT_ID=prj_api… npx vercel deploy --prod
VERCEL_ORG_ID=team_… VERCEL_PROJECT_ID=prj_admin… npx vercel deploy --prod
```

## 4. Check the deployment

1. Open `https://<api-project>.vercel.app/api/v1/health`. All four values should be `ok`. On the first request after the API has been idle, Redis can briefly report `unavailable` while it connects. Reload once.
2. Open the admin URL and sign in with `DEV_AUTH_TOKEN`. Add, review and publish questions there.
3. Build the phone app against the hosted API, for example for an Android APK:

   ```sh
   cd apps/mobile
   EXPO_PUBLIC_API_URL=https://<api-project>.vercel.app/api/v1 npx expo prebuild --platform android
   cd android && ./gradlew assembleRelease
   ```

Students can register with email or phone in the app. In demo mode the phone code is shown on screen, and no SMS is sent.

## Limits to tell the client about

- A cold API start takes a few seconds. The phone app waits up to 15 seconds.
- Sign-in sessions last 4 hours, and the app does not yet notice when one expires. Sign out and back in if syncing seems stuck.
- Payments, leaderboards, friend challenges and the weekly quiz are on-device previews.
