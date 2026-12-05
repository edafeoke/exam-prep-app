import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const secret = () => randomBytes(32).toString('hex');
const postgresPassword = secret();
const redisPassword = secret();
const minioPassword = secret();
const values = {
  POSTGRES_PASSWORD: postgresPassword,
  DATABASE_URL: `postgresql://exam_prep:${postgresPassword}@127.0.0.1:55432/exam_prep?schema=public`,
  REDIS_PASSWORD: redisPassword,
  REDIS_URL: `redis://:${redisPassword}@127.0.0.1:56379/0`,
  MINIO_ROOT_PASSWORD: minioPassword,
  S3_SECRET_KEY: minioPassword,
  JWT_SECRET: secret(),
  DEV_AUTH_TOKEN: secret(),
};

let env;
try {
  env = await readFile(new URL('.env', root), 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const template = await readFile(new URL('.env.example', root), 'utf8');
  env = template.replace(/^([A-Z0-9_]+)=$/gm, (line, key) =>
    key in values ? `${key}=${values[key]}` : line,
  );
  await writeFile(new URL('.env', root), env, { mode: 0o600, flag: 'wx' });
}

await mkdir(new URL('apps/mobile/', root), { recursive: true });
const mobileUrl = env.match(/^EXPO_PUBLIC_API_URL=(.+)$/m)?.[1];
if (mobileUrl) {
  try {
    await writeFile(
      new URL('apps/mobile/.env.local', root),
      `EXPO_PUBLIC_API_URL=${mobileUrl}\n`,
      { mode: 0o600, flag: 'wx' },
    );
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
console.log('Environment files are ready. Existing files were preserved.');
