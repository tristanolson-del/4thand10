export const prerender = false;

import type { APIRoute } from 'astro';
import { get } from '@vercel/blob';
import { isThumbnailPathname, sniffImageType } from '../../lib/submission';

// Streams one private thumbnail from the Blob store so reviewers can open or
// preview it from the submission issue. Only paths under thumbnails/ with an
// image extension are served, the bytes must really be a JPG, PNG, or WebP,
// and nothing here lists the store.
const notFound = () =>
  new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export const GET: APIRoute = async ({ url }) => {
  const pathname = url.searchParams.get('path') ?? '';
  if (!isThumbnailPathname(pathname)) return notFound();

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token && !import.meta.env.DEV) return notFound();

  try {
    const result = await get(pathname, { access: 'private', ...(token ? { token } : {}) });
    if (!result || result.statusCode !== 200 || !result.stream) return notFound();
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
    const kind = sniffImageType(bytes);
    if (!kind) return notFound();

    const filename = (pathname.split('/').pop() ?? 'thumbnail').replace(/["\\]/g, '');
    const download = url.searchParams.get('download') === '1';
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': kind,
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': (download ? 'attachment' : 'inline') + '; filename="' + filename + '"',
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch {
    return notFound();
  }
};
