export const prerender = false;

import type { APIRoute } from 'astro';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import {
  MAX_AUDIO_BYTES,
  audioExtension,
  isAllowedAudioType,
  isAllowedSubmitOrigin,
  issueBody,
  issueTitle,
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

async function rawFromRequest(request: Request): Promise<{ raw: Record<string, unknown>; file: File | null }> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const data = await request.json();
    if (typeof data !== 'object' || data === null) return { raw: {}, file: null };
    return { raw: data as Record<string, unknown>, file: null };
  }

  const form = await request.formData();
  const raw: Record<string, unknown> = {};
  let file: File | null = null;
  for (const [key, value] of form.entries()) {
    if (value instanceof File) {
      if (key === 'audio' && value.size > 0) file = value;
      continue;
    }
    raw[key] = value;
  }
  return { raw, file };
}

async function saveLocal(data: ValidSubmission, file: File | null) {
  const dir = path.join(process.cwd(), '.submissions');
  await mkdir(dir, { recursive: true });
  const id = `${Date.now()}-${randomBytes(4).toString('hex')}`;
  let localAudioPath: string | null = null;
  if (file) {
    const ext = audioExtension(file.name) ?? '.m4a';
    localAudioPath = path.join(dir, `${id}${ext}`);
    await writeFile(localAudioPath, Buffer.from(await file.arrayBuffer()));
  }
  const jsonPath = path.join(dir, `${id}.json`);
  await writeFile(
    jsonPath,
    JSON.stringify(
      {
        ...data,
        localAudioPath,
        storedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  return { stored: 'dev-log' as const, jsonPath, localAudioPath };
}

async function createGithubIssue(data: ValidSubmission): Promise<{ url: string } | { error: string; status: number }> {
  const token = process.env.GITHUB_SUBMISSIONS_TOKEN;
  const repo = process.env.GITHUB_SUBMISSIONS_REPO || DEFAULT_REPO;
  if (!token) return { error: 'Submissions are not configured yet.', status: 503 };

  const payload = {
    title: issueTitle(data),
    body: issueBody(data, new Date().toISOString()),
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
  try {
    ({ raw, file } = await rawFromRequest(request));
  } catch {
    return failure(request, "We couldn't read that form. Try again.");
  }

  const parsed = parseSubmission(raw);
  if (!parsed.ok) return failure(request, parsed.error);
  if (parsed.spam) return success(request, { stored: 'ignored' });

  const data = parsed.data;

  if (file) {
    if (!import.meta.env.DEV) {
      return failure(
        request,
        'Attach the clip in the browser so it can upload directly. Refresh and try again.',
        413,
      );
    }
    if (file.size > MAX_AUDIO_BYTES || !isAllowedAudioType(file.type, file.name)) {
      return failure(request, 'That clip has to be an MP3, M4A, WAV, AAC, or OGG file under 25 MB.');
    }
  }

  const token = process.env.GITHUB_SUBMISSIONS_TOKEN;
  if (!token && import.meta.env.DEV) {
    const saved = await saveLocal(data, file);
    return success(request, { stored: saved.stored });
  }

  if (file && import.meta.env.DEV) {
    await saveLocal(data, file);
  }

  const result = await createGithubIssue(data);
  if ('error' in result) return failure(request, result.error, result.status);
  return success(request, { stored: 'github', issueUrl: result.url });
};
