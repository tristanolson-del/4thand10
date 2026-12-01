export const prerender = false;

import type { APIRoute } from 'astro';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import {
  AUDIO_MIME_TYPES,
  MAX_AUDIO_BYTES,
  audioExtension,
  isAllowedSubmitOrigin,
} from '../../lib/submission';

export const POST: APIRoute = async ({ request }) => {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return new Response(JSON.stringify({ error: 'Audio uploads are not configured yet.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return new Response(JSON.stringify({ error: 'That upload request was not valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async (pathname) => {
        if (!isAllowedSubmitOrigin(request)) {
          throw new Error('That request did not look right.');
        }
        const ext = audioExtension(pathname);
        if (!ext) {
          throw new Error('That clip has to be an MP3, M4A, WAV, AAC, or OGG file under 25 MB.');
        }
        return {
          allowedContentTypes: [...AUDIO_MIME_TYPES],
          maximumSizeInBytes: MAX_AUDIO_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 10 * 60 * 1000,
          // Private client uploads: official docs accept access on upload() and here when the SDK supports it.
          access: 'private' as const,
        };
      },
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'That upload failed.';
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
