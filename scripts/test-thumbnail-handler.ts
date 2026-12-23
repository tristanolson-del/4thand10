import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  IMAGE_SIZE_ERROR,
  IMAGE_TYPE_ERROR,
  IMAGE_UPLOAD_ERROR,
  MAX_IMAGE_BYTES,
  blobClientUploadOptions,
  blobImageClientUploadOptions,
  isThumbnailPathname,
  issueBody,
  parseSubmission,
  sniffImageType,
} from '../src/lib/submission.ts';

const base = {
  name: 'Mehdi',
  email: 'writer@example.com',
  topic: 'College Football',
  headline: 'A test take',
  body: 'This is a long enough article body for the form.',
  original: 'on',
};

const image = {
  imageUrl: 'https://abc123.private.blob.vercel-storage.com/thumbnails/photo-Xy12.jpg',
  imagePathname: 'thumbnails/photo-Xy12.jpg',
  imageContentType: 'image/jpeg',
  imageSize: '204800',
  imageOriginalName: 'photo.jpg',
};

test('sniffs jpg, png, webp and rejects gif', () => {
  assert.equal(sniffImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(sniffImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), 'image/png');
  assert.equal(sniffImageType(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), 'image/webp');
  assert.equal(sniffImageType(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])), null);
});

test('thumbnail paths stay under thumbnails/ with an image extension', () => {
  assert.equal(isThumbnailPathname('thumbnails/photo-Xy12.jpg'), true);
  assert.equal(isThumbnailPathname('thumbnails/photo.webp'), true);
  assert.equal(isThumbnailPathname('submissions/clip.mp3'), false);
  assert.equal(isThumbnailPathname('thumbnails/../submissions/x.jpg'), false);
  assert.equal(isThumbnailPathname('thumbnails/a/b.jpg'), false);
  assert.equal(isThumbnailPathname('thumbnails/x.gif'), false);
  const opts = blobImageClientUploadOptions('thumbnails/photo.png');
  assert.equal(opts.maximumSizeInBytes, MAX_IMAGE_BYTES);
  assert.deepEqual(opts.allowedContentTypes, ['image/jpeg', 'image/png', 'image/webp']);
  assert.equal(opts.access, 'private');
  assert.throws(() => blobImageClientUploadOptions('submissions/clip.mp3'), { message: IMAGE_TYPE_ERROR });
  // Audio uploads are unchanged.
  assert.ok(blobClientUploadOptions('submissions/take.m4a').allowedContentTypes.includes('audio/mp4'));
});

test('parseSubmission accepts a thumbnail and keeps audio working', () => {
  const ok = parseSubmission({ ...base, ...image });
  assert.ok(ok.ok && !ok.spam);
  if (ok.ok && !ok.spam) assert.equal(ok.data.image?.pathname, 'thumbnails/photo-Xy12.jpg');
  const none = parseSubmission(base);
  assert.ok(none.ok && !none.spam);
  if (none.ok && !none.spam) assert.equal(none.data.image, null);
});

test('parseSubmission rejects bad thumbnail metadata', () => {
  const badHost = parseSubmission({ ...base, ...image, imageUrl: 'https://evil.example.com/thumbnails/photo-Xy12.jpg' });
  assert.deepEqual(badHost, { ok: false, error: IMAGE_UPLOAD_ERROR });
  const mismatch = parseSubmission({ ...base, ...image, imagePathname: 'thumbnails/other.jpg' });
  assert.deepEqual(mismatch, { ok: false, error: IMAGE_UPLOAD_ERROR });
  const audioPath = parseSubmission({
    ...base,
    ...image,
    imageUrl: 'https://abc123.private.blob.vercel-storage.com/submissions/clip.mp3',
    imagePathname: 'submissions/clip.mp3',
  });
  assert.deepEqual(audioPath, { ok: false, error: IMAGE_UPLOAD_ERROR });
  const big = parseSubmission({ ...base, ...image, imageSize: String(MAX_IMAGE_BYTES + 1) });
  assert.deepEqual(big, { ok: false, error: IMAGE_SIZE_ERROR });
  const gif = parseSubmission({ ...base, ...image, imageContentType: 'image/gif' });
  assert.deepEqual(gif, { ok: false, error: IMAGE_TYPE_ERROR });
});

test('issue body links and previews the thumbnail', () => {
  const parsed = parseSubmission({ ...base, ...image });
  assert.ok(parsed.ok && !parsed.spam);
  if (!parsed.ok || parsed.spam) return;
  const body = issueBody(parsed.data, '2026-12-23T00:00:00.000Z', { siteOrigin: 'https://4thand10.com' });
  assert.ok(body.includes('Thumbnail link: https://4thand10.com/api/submission-image?path=thumbnails%2Fphoto-Xy12.jpg'));
  assert.ok(body.includes('![Thumbnail: photo.jpg](https://4thand10.com/api/submission-image?path=thumbnails%2Fphoto-Xy12.jpg)'));
  const none = parseSubmission(base);
  if (none.ok && !none.spam) assert.ok(issueBody(none.data, '2026-12-23T00:00:00.000Z').includes('Thumbnail: (none)'));
});
