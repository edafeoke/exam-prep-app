const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');

test('Prisma connects to the migrated PostgreSQL database', async () => {
  const { PrismaService } = require('../dist/database/prisma.service.js');
  const database = new PrismaService();
  try {
    assert.equal(await database.examCategory.count(), 3);
    assert.ok(Number.isInteger(await database.question.count()));
  } finally {
    await database.$disconnect();
  }
});

test('the S3 adapter round-trips an object through MinIO and cleans up', async () => {
  const { S3StorageService } = require('../dist/storage/s3-storage.service.js');
  const storage = new S3StorageService();
  const key = `development-tests/${randomUUID()}.txt`;
  const contents = Buffer.from('Storage integration test');
  try {
    assert.equal(await storage.exists(key), false);
    await storage.upload(key, contents, 'text/plain');
    assert.equal(await storage.exists(key), true);
    assert.deepEqual(await storage.download(key), contents);
    const url = await storage.signDownload(key, 60);
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), contents.toString());
  } finally {
    await storage.delete(key);
    storage.onModuleDestroy();
  }
});
