const assert = require('node:assert/strict');
const { test } = require('node:test');

test('production rejects explicitly enabled development authentication', () => {
  const { envSchema } = require('../dist/config/environment.js');
  const result = envSchema.safeParse({
    NODE_ENV: 'production',
    APP_ENV: 'production',
    DEV_AUTH_ENABLED: 'true',
    DEV_AUTH_TOKEN: 'a'.repeat(32),
    ADMIN_URL: 'https://admin.example.test',
    DATABASE_URL: 'postgresql://user:secret@db.example.test/exam_prep',
    REDIS_URL: 'redis://:secret@cache.example.test:6379/0',
    S3_ENDPOINT: 'https://objects.example.test',
    S3_REGION: 'us-east-1',
    S3_BUCKET: 'exam-prep-uploads',
    S3_ACCESS_KEY: 'exam-prep',
    S3_SECRET_KEY: 'b'.repeat(32),
    JWT_SECRET: 'c'.repeat(32),
  });
  assert.equal(result.success, false);
  assert.ok(
    result.error.issues.some((issue) =>
      issue.path.includes('DEV_AUTH_ENABLED'),
    ),
  );
});

test('a hosted demo may use development sign-in only with APP_ENV=development', () => {
  const { envSchema } = require('../dist/config/environment.js');
  const base = {
    NODE_ENV: 'production',
    DEV_AUTH_ENABLED: 'true',
    DEV_AUTH_TOKEN: 'a'.repeat(32),
    ADMIN_URL: 'https://admin.example.test',
    DATABASE_URL: 'postgresql://user:secret@db.example.test/exam_prep',
    REDIS_URL: 'rediss://:secret@cache.example.test:6379/0',
    S3_ENDPOINT: 'https://objects.example.test',
    S3_REGION: 'auto',
    S3_BUCKET: 'exam-prep-uploads',
    S3_ACCESS_KEY: 'exam-prep',
    S3_SECRET_KEY: 'b'.repeat(32),
    JWT_SECRET: 'c'.repeat(32),
  };
  assert.equal(
    envSchema.safeParse({ ...base, APP_ENV: 'development' }).success,
    false,
  );
  assert.equal(
    envSchema.safeParse({
      ...base,
      APP_ENV: 'development',
      DEMO_DEPLOYMENT: 'true',
    }).success,
    true,
  );
  assert.equal(
    envSchema.safeParse({
      ...base,
      APP_ENV: 'production',
      DEMO_DEPLOYMENT: 'true',
    }).success,
    false,
  );
});

test('the shared API URL validator allows a LAN address and rejects route prefixes that break clients', () => {
  const { apiBaseUrl } = require('@exam-prep/config');
  assert.equal(
    apiBaseUrl('http://192.168.0.82:4000/api/v1/', 'API_URL'),
    'http://192.168.0.82:4000/api/v1',
  );
  assert.throws(() => apiBaseUrl('https://example.test/v1', 'API_URL'));
});

test('student credentials produce unique digests and reject incorrect and malformed passwords', async () => {
  const {
    hashStudentPassword,
    verifyStudentPassword,
  } = require('../dist/modules/student-password.js');
  const password = 'a local example passphrase';
  const first = await hashStudentPassword(password);
  assert.notEqual(first, await hashStudentPassword(password));
  assert.equal(first.includes(password), false);
  assert.equal(await verifyStudentPassword(password, first), true);
  assert.equal(await verifyStudentPassword('incorrect', first), false);
  assert.equal(await verifyStudentPassword(password, 'invalid-digest'), false);
});

test('student sign-up rejects a role and phone auth accepts Nigerian and international formats', () => {
  const {
    emailRegistrationSchema,
    phoneRequestSchema,
  } = require('@exam-prep/validation');
  assert.equal(
    emailRegistrationSchema.safeParse({
      email: 'student@example.test',
      password: 'a local example passphrase',
      role: 'ADMIN',
    }).success,
    false,
  );
  assert.equal(
    phoneRequestSchema.parse({ phone: '0803 123 4567' }).phone,
    '+2348031234567',
  );
  assert.equal(
    phoneRequestSchema.parse({ phone: '+44 7700 900123' }).phone,
    '+447700900123',
  );
  assert.equal(phoneRequestSchema.safeParse({ phone: '1234' }).success, false);
});
