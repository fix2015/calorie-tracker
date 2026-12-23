const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const s3 = require('../services/s3');
const ms = require('../services/microservices');
const { collectUserFileUrls, purgeUserMedia } = require('../services/accountCleanup');

const ENV_KEYS = ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_S3_BUCKET', 'AWS_S3_REGION', 'UPLOAD_DIR'];
let savedEnv;
let sent;
const realMs = { getUserStories: ms.getUserStories, deleteStory: ms.deleteStory, deleteUserNotifications: ms.deleteUserNotifications };

beforeEach(() => {
  savedEnv = Object.fromEntries(ENV_KEYS.map(k => [k, process.env[k]]));
  process.env.AWS_ACCESS_KEY_ID = 'test';
  process.env.AWS_SECRET_ACCESS_KEY = 'test';
  process.env.AWS_S3_BUCKET = 'calorie-bucket';
  process.env.AWS_S3_REGION = 'eu-central-1';
  sent = [];
  s3._setS3Client({ send: async (cmd) => { sent.push(cmd.input); return {}; } });
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]; else process.env[k] = savedEnv[k];
  }
  s3._setS3Client(null);
  Object.assign(ms, realMs);
});

test('storedFileLocation only accepts our bucket and local uploads', () => {
  assert.deepStrictEqual(
    s3.storedFileLocation('https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/abc.jpg'),
    { s3Key: 'uploads/abc.jpg' },
  );
  assert.ok(s3.storedFileLocation('/uploads/123-x.jpg').localFile.endsWith('123-x.jpg'));
  assert.strictEqual(s3.storedFileLocation('https://images.openfoodfacts.org/images/products/1.jpg'), null);
  assert.strictEqual(s3.storedFileLocation('https://other-bucket.s3.eu-central-1.amazonaws.com/uploads/abc.jpg'), null);
  assert.strictEqual(s3.storedFileLocation('https://calorie-bucket.s3.eu-central-1.amazonaws.com/videos/a.mp4'), null);
  assert.strictEqual(s3.storedFileLocation('/uploads/../secret'), null);
  assert.strictEqual(s3.storedFileLocation(null), null);
});

test('deleteStoredFile deletes the S3 object and ignores foreign URLs', async () => {
  assert.strictEqual(await s3.deleteStoredFile('https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/abc.jpg'), true);
  assert.strictEqual(await s3.deleteStoredFile('https://images.openfoodfacts.org/x.jpg'), false);
  assert.deepStrictEqual(sent, [{ Bucket: 'calorie-bucket', Key: 'uploads/abc.jpg' }]);
});

test('deleteStoredFile removes local uploads and never throws', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uploads-'));
  process.env.UPLOAD_DIR = dir;
  fs.writeFileSync(path.join(dir, 'photo.jpg'), 'x');
  assert.strictEqual(await s3.deleteStoredFile('/uploads/photo.jpg'), true);
  assert.strictEqual(fs.existsSync(path.join(dir, 'photo.jpg')), false);
  assert.strictEqual(await s3.deleteStoredFile('/uploads/photo.jpg'), false); // already gone

  s3._setS3Client({ send: async () => { throw new Error('AccessDenied'); } });
  assert.strictEqual(await s3.deleteStoredFile('https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/a.jpg'), false);
});

test('collectUserFileUrls gathers the avatar and meal photos once each', async () => {
  const prisma = {
    user: { findUnique: async () => ({ avatarUrl: 'https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/avatar.jpg' }) },
    meal: { findMany: async () => [{ photoUrl: '/uploads/a.jpg' }, { photoUrl: '/uploads/a.jpg' }, { photoUrl: '/uploads/b.jpg' }] },
  };
  const urls = await collectUserFileUrls(prisma, 'u1');
  assert.deepStrictEqual(urls.sort(), ['/uploads/a.jpg', '/uploads/b.jpg', 'https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/avatar.jpg'].sort());
});

test('purgeUserMedia deletes photos, stories and notifications, and survives failures', async () => {
  const deletedStories = [];
  let notificationsFor = null;
  ms.getUserStories = async () => ({ stories: [{ id: 's1' }, { id: 's2' }] });
  ms.deleteStory = async (id) => { deletedStories.push(id); return id === 's2' ? null : { deleted: true }; };
  ms.deleteUserNotifications = async (userId) => { notificationsFor = userId; return { success: true }; };

  await purgeUserMedia('u1', [
    'https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/meal1.jpg',
    'https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/avatar.jpg',
    'https://images.openfoodfacts.org/x.jpg',
  ]);

  assert.deepStrictEqual(sent.map(i => i.Key).sort(), ['uploads/avatar.jpg', 'uploads/meal1.jpg']);
  assert.deepStrictEqual(deletedStories, ['s1', 's2']);
  assert.strictEqual(notificationsFor, 'u1');
});

test('purgeUserMedia does not throw when the services are down', async () => {
  ms.getUserStories = async () => { throw new Error('down'); };
  ms.deleteUserNotifications = async () => null;
  await purgeUserMedia('u1', ['https://calorie-bucket.s3.eu-central-1.amazonaws.com/uploads/m.jpg']);
  assert.strictEqual(sent.length, 1);
});
