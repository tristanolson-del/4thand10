import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AUDIO_MIME_TYPES,
  AUDIO_TYPE_ERROR,
  MAX_AUDIO_BYTES,
  audioExtension,
  audioMimeFromSrc,
  blobClientUploadOptions,
  isAllowedAudioType,
  parseSubmission,
  recordedAudioFilename,
} from '../src/lib/submission.ts';

const sample = {
  name: 'Mike',
  email: 'mike@example.com',
  topic: 'College Football',
  headline: 'A test take',
  body: 'This is a long enough article body for the form.',
  original: 'on',
  audioUrl: 'https://abc123.blob.vercel-storage.com/submissions/take.webm',
  audioPathname: 'submissions/take.webm',
  audioSize: '2048',
};

test('accepts webm and m4a types, including codec suffixes', () => {
  assert.equal(audioExtension('take.webm'), '.webm');
  assert.equal(audioExtension('take.m4a'), '.m4a');
  assert.equal(audioMimeFromSrc('/audio/clip.webm'), 'audio/webm');
  assert.equal(audioMimeFromSrc('/audio/clip.m4a'), 'audio/mp4');
  assert.equal(isAllowedAudioType('audio/webm', 'take.webm'), true);
  assert.equal(isAllowedAudioType('audio/webm;codecs=opus', 'take.webm'), true);
  assert.equal(isAllowedAudioType('video/webm', 'take.webm'), true);
  assert.equal(isAllowedAudioType('audio/mp4', 'take.m4a'), true);
  assert.equal(isAllowedAudioType('audio/x-m4a', 'voice-memo.m4a'), true);
  assert.equal(isAllowedAudioType('audio/mpeg', 'take.mp3'), true);
  assert.equal(isAllowedAudioType('audio/webm', 'take.exe'), false);
  assert.equal(recordedAudioFilename('audio/webm;codecs=opus'), 'take.webm');
  assert.equal(recordedAudioFilename('audio/mp4'), 'take.m4a');
});

test('blob upload options allow webm and m4a and reject unknown types', () => {
  const webm = blobClientUploadOptions('submissions/take.webm');
  const m4a = blobClientUploadOptions('submissions/take.m4a');
  assert.ok(webm.allowedContentTypes.includes('audio/webm'));
  assert.ok(webm.allowedContentTypes.includes('video/webm'));
  assert.ok(m4a.allowedContentTypes.includes('audio/mp4'));
  assert.equal(webm.maximumSizeInBytes, MAX_AUDIO_BYTES);
  assert.deepEqual(webm.allowedContentTypes, [...AUDIO_MIME_TYPES]);
  assert.throws(() => blobClientUploadOptions('submissions/take.exe'), {
    message: AUDIO_TYPE_ERROR,
  });
});

test('parseSubmission accepts a recorded webm clip', () => {
  const result = parseSubmission({
    ...sample,
    audioContentType: 'audio/webm;codecs=opus',
    audioOriginalName: 'take.webm',
  });
  assert.equal(result.ok, true);
  if (!result.ok || result.spam) {
    throw new Error('expected a valid webm submission');
  }
  assert.equal(result.data.audio?.originalName, 'take.webm');
  assert.equal(result.data.audio?.contentType, 'audio/webm;codecs=opus');
});

test('parseSubmission accepts an m4a clip', () => {
  const result = parseSubmission({
    ...sample,
    audioUrl: 'https://abc123.blob.vercel-storage.com/submissions/take.m4a',
    audioPathname: 'submissions/take.m4a',
    audioContentType: 'audio/mp4',
    audioOriginalName: 'take.m4a',
  });
  assert.equal(result.ok, true);
  if (!result.ok || result.spam) {
    throw new Error('expected a valid m4a submission');
  }
  assert.equal(result.data.audio?.originalName, 'take.m4a');
});

async function postAudioToken(base: string, pathname: string) {
  const response = await fetch(new URL('/api/submit-audio', base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: new URL(base).origin },
    body: JSON.stringify({
      type: 'blob.generate-client-token',
      payload: {
        pathname,
        multipart: false,
        clientPayload: null,
      },
    }),
  });
  const body = (await response.json()) as { type?: string; error?: string; clientToken?: string };
  return { status: response.status, body };
}

test('submit-audio handler accepts synthetic webm and m4a token requests', async (t) => {
  const base = process.env.SUBMIT_AUDIO_BASE;
  if (!base) {
    t.skip('Set SUBMIT_AUDIO_BASE to test the live handler over HTTP.');
    return;
  }

  const webm = await postAudioToken(base, 'submissions/take.webm');
  assert.equal(webm.status, 200, webm.body.error || 'webm token request failed');
  assert.equal(webm.body.type, 'blob.generate-client-token');
  assert.equal(typeof webm.body.clientToken, 'string');

  const m4a = await postAudioToken(base, 'submissions/take.m4a');
  assert.equal(m4a.status, 200, m4a.body.error || 'm4a token request failed');
  assert.equal(m4a.body.type, 'blob.generate-client-token');
  assert.equal(typeof m4a.body.clientToken, 'string');

  const rejected = await postAudioToken(base, 'submissions/take.exe');
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.error, AUDIO_TYPE_ERROR);
});
