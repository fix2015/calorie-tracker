const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const MAX_WIDTH = 1200;
const MAX_HEIGHT = 1200;
const JPEG_QUALITY = 80;

let s3Client = null;

function getS3Client() {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.AWS_S3_REGION || 'eu-central-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
}

function isS3Configured() {
  return !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_S3_BUCKET);
}

/**
 * Resize image and upload to S3.
 * Returns the public S3 URL.
 * Falls back to local storage if S3 is not configured.
 */
async function uploadImage(filePath, opts = {}) {
  const maxW = opts.maxWidth || MAX_WIDTH;
  const maxH = opts.maxHeight || MAX_HEIGHT;
  const cover = opts.cover || false;
  const buffer = fs.readFileSync(filePath);

  // Resize with sharp
  const resized = await sharp(buffer)
    .resize(maxW, maxH, { fit: cover ? 'cover' : 'inside', withoutEnlargement: !cover })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();

  if (!isS3Configured()) {
    // Fallback: overwrite local file with resized version
    fs.writeFileSync(filePath, resized);
    return null; // signal caller to use local path
  }

  const bucket = process.env.AWS_S3_BUCKET;
  const region = process.env.AWS_S3_REGION || 'eu-central-1';
  const key = `uploads/${crypto.randomUUID()}.jpg`;

  await getS3Client().send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: resized,
    ContentType: 'image/jpeg',
  }));

  // Clean up local file after S3 upload
  fs.unlink(filePath, () => {});

  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

/**
 * Where a stored photo URL lives: { s3Key } for our bucket, { localFile } for the local uploads/
 * fallback, or null for anything else (Open Food Facts images, demo photos, other hosts).
 */
function storedFileLocation(url) {
  if (typeof url !== 'string' || !url) return null;
  const local = url.match(/^\/uploads\/([A-Za-z0-9._-]+)$/);
  if (local) return { localFile: path.join(process.env.UPLOAD_DIR || './uploads', local[1]) };
  const bucket = process.env.AWS_S3_BUCKET;
  if (!bucket) return null;
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname;
  if (host !== `${bucket}.s3.amazonaws.com` && !(host.startsWith(`${bucket}.s3.`) && host.endsWith('.amazonaws.com'))) return null;
  const key = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!key.startsWith('uploads/') || key.includes('..')) return null;
  return { s3Key: key };
}

/**
 * Delete a photo we stored (S3 object or local upload). Best effort: never throws, returns true when
 * something was deleted. URLs we don't own are ignored.
 */
async function deleteStoredFile(url) {
  const loc = storedFileLocation(url);
  if (!loc) return false;
  try {
    if (loc.localFile) {
      await fs.promises.unlink(loc.localFile);
      return true;
    }
    if (!isS3Configured()) return false;
    await getS3Client().send(new DeleteObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: loc.s3Key }));
    return true;
  } catch (err) {
    if (err && err.code === 'ENOENT') return false;
    console.error('[storage] delete failed:', loc.s3Key || path.basename(loc.localFile), err && err.message);
    return false;
  }
}

/** Tests only: swap the S3 client. */
function _setS3Client(client) {
  s3Client = client;
}

module.exports = { uploadImage, isS3Configured, deleteStoredFile, storedFileLocation, _setS3Client };
