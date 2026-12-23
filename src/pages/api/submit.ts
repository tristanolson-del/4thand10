export const prerender = false;

import type { APIRoute } from 'astro';
import { mkdir, writeFile } from 'node:fs/promises';
import { get, put } from '@vercel/blob';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import {
  AUDIO_TYPE_ERROR,
  MAX_AUDIO_BYTES,
  audioExtension,
  isAllowedAudioType,
  isAllowedSubmitOrigin,
  IMAGE_PATH_PREFIX,
  IMAGE_SIZE_ERROR,
  IMAGE_TYPE_ERROR,
  IMAGE_UPLOAD_ERROR,
  MAX_IMAGE_BYTES,
  imageKindExtension,
  sniffImageType,
  issueBody,
  issueTitle,
  type ImageAttachment,
  type ImageKind,
  parseSubmission,
  type ValidSubmission,
} from '../../lib/submission';

const DEFAULT_REPO = 'tristan859/4thand10';

function wantsJson(request: Request): boolean {
  const accept = request.headers.get('accept') ?? '';
  const contentType = request.headers.get('content-type') ?? '';
  return accept.includes('application/json') || contentType.includes('application/json');
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function formRedirect(request: Request, sent: boolean, message?: string) {
  const dest = new URL('/submit', new URL(request.url).origin);
  if (sent) {
    dest.searchParams.set('sent', '1');
  } else {
    dest.searchParams.set('error', '1');
    if (message) dest.searchParams.set('message', message);
  }
  return new Response(null, {
    status: 303,
    headers: { Location: `${dest.pathname}${dest.search}` },
  });
}

function success(request: Request, payload: { stored: string; issueUrl?: string }) {
  if (wantsJson(request)) return jsonResponse({ ok: true, ...payload });
  return formRedirect(request, true);
}

function failure(request: Request, message: string, status = 400) {
  if (wantsJson(request)) return jsonResponse({ ok: false, error: message }, status);
  return formRedirect(request, false, message);
}

type RequestFiles = { raw: Record<string, unknown>; file: File | null; imageFile: File | null };

async function rawFromRequest(request: Request): Promise<RequestFiles> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const data = await request.json();
    if (typeof data !== 'object' || data === null) return { raw: {}, file: null, imageFile: null };
    return { raw: data as Record<string, unknown>, file: null, imageFile: null };
  }

  const form = await request.formData();
  const raw: Record<string, unknown> = {};
  let file: File | null = null;
  let imageFile: File | null = null;
  for (const [key, value] of form.entries()) {
    if (value instanceof File) {
      if (key === 'audio' && value.size > 0) file = value;
      if (key === 'thumbnail' && value.size > 0) imageFile = value;
      continue;
    }
    raw[key] = value;
  }
  return { raw, file, imageFile };
}

type CheckedImage = { bytes: Uint8Array; kind: ImageKind };

function checkImageBytes(bytes: Uint8Array): { ok: true; value: CheckedImage } | { ok: false; error: string } {
  if (bytes.byteLength <= 0) return { ok: false, error: IMAGE_UPLOAD_ERROR };
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { ok: false, error: IMAGE_SIZE_ERROR };
  const kind = sniffImageType(bytes);
  if (!kind) return { ok: false, error: IMAGE_TYPE_ERROR };
  return { ok: true, value: { bytes, kind } };
}

/** Read the uploaded thumbnail back from the private Blob store and check its real bytes. */
async function loadStoredImage(
  image: ImageAttachment,
): Promise<{ ok: true; value: CheckedImage } | { ok: false; error: string; status: number }> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token && !import.meta.env.DEV) {
    return { ok: false, error: 'Image uploads are not configured yet.', status: 503 };
  }
  try {
    const result = await get(image.pathname, { access: 'private', useCache: false, ...(token ? { token } : {}) });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return { ok: false, error: IMAGE_UPLOAD_ERROR, status: 400 };
    }
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
    const checked = checkImageBytes(bytes);
    if (!checked.ok) return { ok: false, error: checked.error, status: 400 };
    return checked;
  } catch {
    return { ok: false, error: IMAGE_UPLOAD_ERROR, status: 400 };
  }
}

function safeImageName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'thumbnail';
  const cleaned = base
    .replace(/\.(jpe?g|png|webp)$/i, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'thumbnail';
}

async function saveLocal(data: ValidSubmission, file: File | null, image?: CheckedImage | null, imageName?: string) {
  const dir = path.join(process.cwd(), '.submissions');
  await mkdir(dir, { recursive: true });
  const id = `${Date.now()}-${randomBytes(4).toString('hex')}`;
  let localAudioPath: string | null = null;
  if (file) {
    const ext = audioExtension(file.name) ?? '.m4a';
    localAudioPath = path.join(dir, `${id}${ext}`);
    await writeFile(localAudioPath, Buffer.from(await file.arrayBuffer()));
  }
  let localImagePath: string | null = null;
  if (image) {
    localImagePath = path.join(dir, `${id}-${safeImageName(imageName || 'thumbnail')}${imageKindExtension(image.kind)}`);
    await writeFile(localImagePath, image.bytes);
  }
  const jsonPath = path.join(dir, `${id}.json`);
  await writeFile(
    jsonPath,
    JSON.stringify(
      {
        ...data,
        localAudioPath,
        localImagePath,
        storedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  return { stored: 'dev-log' as const, jsonPath, localAudioPath };
}

async function createGithubIssue(
  data: ValidSubmission,
  options: { siteOrigin?: string; image?: ImageAttachment | null } = {},
): Promise<{ url: string } | { error: string; status: number }> {
  const token = process.env.GITHUB_SUBMISSIONS_TOKEN;
  const repo = process.env.GITHUB_SUBMISSIONS_REPO || DEFAULT_REPO;
  if (!token) return { error: 'Submissions are not configured yet.', status: 503 };

  const payload = {
    title: issueTitle(data),
    body: issueBody(data, new Date().toISOString(), options),
    labels: ['submission'],
  };

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': '4thand10-submit',
  };

  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (res.status === 422) {
    const retry = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: payload.title, body: payload.body }),
    });
    if (!retry.ok) {
      return { error: "We couldn't save that pitch right now. Try again.", status: 502 };
    }
    const json = (await retry.json()) as { html_url?: string };
    return { url: json.html_url ?? '' };
  }

  if (!res.ok) {
    return { error: "We couldn't save that pitch right now. Try again.", status: 502 };
  }

  const json = (await res.json()) as { html_url?: string };
  return { url: json.html_url ?? '' };
}

export const POST: APIRoute = async ({ request }) => {
  if (!isAllowedSubmitOrigin(request)) {
    return failure(request, 'That request did not look right.', 403);
  }

  let raw: Record<string, unknown>;
  let file: File | null;
  let imageFile: File | null;
  try {
    ({ raw, file, imageFile } = await rawFromRequest(request));
  } catch {
    return failure(request, "We couldn't read that form. Try again.");
  }

  const parsed = parseSubmission(raw);
  if (!parsed.ok) return failure(request, parsed.error);
  if (parsed.spam) return success(request, { stored: 'ignored' });

  const data = parsed.data;

  // Thumbnail: either uploaded straight to the Blob store (normal path) or, in
  // local dev only, sent as a multipart file.
  let checkedImage: CheckedImage | null = null;
  let issueImage: ImageAttachment | null = data.image;
  let localImageName = '';
  if (imageFile) {
    if (!import.meta.env.DEV) {
      return failure(request, 'Attach the thumbnail in the browser so it can upload directly. Refresh and try again.', 413);
    }
    const checked = checkImageBytes(new Uint8Array(await imageFile.arrayBuffer()));
    if (!checked.ok) return failure(request, checked.error);
    checkedImage = checked.value;
    localImageName = imageFile.name;
    issueImage = {
      url: '',
      pathname: `${IMAGE_PATH_PREFIX}${safeImageName(imageFile.name)}`,
      contentType: checked.value.kind,
      size: checked.value.bytes.byteLength,
      originalName: imageFile.name,
    };
  } else if (data.image) {
    const stored = await loadStoredImage(data.image);
    if (!stored.ok) return failure(request, stored.error, stored.status);
    checkedImage = stored.value;
    localImageName = data.image.originalName;
    issueImage = { ...data.image, contentType: stored.value.kind, size: stored.value.bytes.byteLength };
  }

  const siteOrigin = new URL(request.url).origin;

  if (file) {
    if (!import.meta.env.DEV) {
      return failure(
        request,
        'Attach the clip in the browser so it can upload directly. Refresh and try again.',
        413,
      );
    }
    if (file.size > MAX_AUDIO_BYTES || !isAllowedAudioType(file.type, file.name)) {
      return failure(request, AUDIO_TYPE_ERROR);
    }
  }

  const token = process.env.GITHUB_SUBMISSIONS_TOKEN;
  if (!token && import.meta.env.DEV) {
    const saved = await saveLocal({ ...data, image: issueImage }, file, checkedImage, localImageName);
    return success(request, { stored: saved.stored });
  }

  // Local dev with a GitHub token: keep a copy, and store the thumbnail privately
  // so the review link in the issue works.
  if (import.meta.env.DEV && (file || checkedImage)) {
    if (imageFile && checkedImage && process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const blob = await put(`${IMAGE_PATH_PREFIX}${safeImageName(imageFile.name)}`, Buffer.from(checkedImage.bytes), {
          access: 'private',
          addRandomSuffix: true,
          contentType: checkedImage.kind,
        });
        issueImage = { url: blob.url, pathname: blob.pathname, contentType: checkedImage.kind, size: checkedImage.bytes.byteLength, originalName: imageFile.name };
      } catch {
        // Keep going; the local copy is still saved below.
      }
    }
    await saveLocal({ ...data, image: issueImage }, file, checkedImage, localImageName);
  }

  const result = await createGithubIssue(data, { siteOrigin, image: issueImage });
  if ('error' in result) return failure(request, result.error, result.status);
  return success(request, { stored: 'github', issueUrl: result.url });
};
