/**
 * Removes a user's stored files after their account is deleted: meal photos and the avatar
 * (S3 or local uploads), story videos (service-video deletes the S3 objects), and their
 * notifications. Best effort: failures are logged and never block or undo the deletion.
 */
const { deleteStoredFile } = require('./s3');
const ms = require('./microservices');

const CONCURRENCY = 8;

async function inBatches(items, fn) {
  for (let i = 0; i < items.length; i += CONCURRENCY) {
    await Promise.allSettled(items.slice(i, i + CONCURRENCY).map(fn));
  }
}

/** The photo URLs to delete for a user: avatar + meal photos, de-duplicated. */
async function collectUserFileUrls(prisma, userId) {
  const [user, meals] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } }),
    prisma.meal.findMany({ where: { userId, photoUrl: { not: null } }, select: { photoUrl: true } }),
  ]);
  const urls = new Set(meals.map(m => m.photoUrl));
  if (user && user.avatarUrl) urls.add(user.avatarUrl);
  return [...urls];
}

async function purgeUserMedia(userId, fileUrls) {
  let failed = 0;
  try {
    await inBatches(fileUrls, async (url) => {
      // deleteStoredFile never throws; false is either "not ours" or a logged failure
      await deleteStoredFile(url);
    });

    const stories = await ms.getUserStories(userId);
    if (stories && Array.isArray(stories.stories)) {
      await inBatches(stories.stories, async (story) => {
        const res = await ms.deleteStory(story.id);
        if (!res) failed += 1;
      });
    }

    await ms.deleteUserNotifications(userId);
  } catch (err) {
    console.error('[account-delete] media cleanup failed:', err && err.message);
  }
  if (failed) console.error(`[account-delete] ${failed} story deletion(s) failed for a deleted user`);
}

module.exports = { collectUserFileUrls, purgeUserMedia };
