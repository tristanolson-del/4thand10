export const prerender = false;

import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import { getPublishedPosts, postSlug } from '../../lib/posts';
import { checkHateSpeech } from '../../lib/comment-filter';
import {
  MAX_BODY,
  MAX_NAME,
  MIN_BODY,
  checkRateLimit,
  cleanText,
  clientIp,
  countLinks,
  hashIp,
  isValidSlug,
  listApproved,
  newCommentId,
  saveComment,
  storageConfigured,
  stripLinks,
  toPublic,
  type StoredComment,
} from '../../lib/comments';

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

async function publishedSlugs(): Promise<Set<string>> {
  const posts = await getPublishedPosts();
  return new Set(posts.map((p) => postSlug(p)));
}

export const GET: APIRoute = async ({ url }) => {
  const slug = url.searchParams.get('slug') ?? '';
  if (!isValidSlug(slug) || !(await publishedSlugs()).has(slug)) return json({ error: 'Unknown article.' }, 404);
  if (!storageConfigured()) return json({ comments: [] });
  try {
    const comments = await listApproved(slug);
    return json({ comments: comments.map(toPublic) });
  } catch {
    return json({ error: 'Comments could not be loaded right now.' }, 500);
  }
};

function sameOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}

export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request, url)) return json({ error: 'Bad origin.' }, 403);
  if (!storageConfigured()) return json({ error: 'Comments are not available right now.' }, 503);

  let data: Record<string, unknown>;
  try {
    const ct = request.headers.get('content-type') ?? '';
    if (ct.includes('application/json')) {
      data = (await request.json()) as Record<string, unknown>;
    } else {
      const form = await request.formData();
      data = Object.fromEntries(form.entries());
    }
  } catch {
    return json({ error: 'Could not read that comment.' }, 400);
  }

  const slug = String(data.slug ?? '');
  if (!isValidSlug(slug) || !(await publishedSlugs()).has(slug)) return json({ error: 'Unknown article.' }, 404);

  // Honeypot: real people never see or fill this field. Pretend it worked.
  if (String(data.website ?? '').trim() !== '') {
    return json({ ok: true, status: 'approved', comment: null }, 200, { 'Set-Cookie': setCookie });
  }

  // Bots submit instantly. Give a friendly error if the form went out too fast.
  const started = Number(data.started ?? 0);
  if (started && Date.now() - started < 2500) {
    return json({ error: 'That was quick. Give it a second and try again.' }, 429);
  }

  let name = cleanText(String(data.name ?? '')).replace(/\s+/g, ' ');
  let body = cleanText(String(data.body ?? ''));

  if (!name) return json({ error: 'Add a display name.' }, 400);
  if (name.length > MAX_NAME) return json({ error: 'Display names can be up to ' + MAX_NAME + ' characters.' }, 400);
  if (body.length < MIN_BODY) return json({ error: 'Write a comment first.' }, 400);
  if (body.length > MAX_BODY) return json({ error: 'Comments can be up to ' + MAX_BODY + ' characters.' }, 400);
  if (countLinks(name) > 0) return json({ error: 'Display names cannot include links.' }, 400);
  if (countLinks(body) > 2) return json({ error: 'Comments can include up to 2 links.' }, 400);
  name = stripLinks(name).text;
  body = body.replace(/\n{3,}/g, '\n\n');

  const ipHash = hashIp(clientIp(request));
  // Also key on a browser cookie, so one browser stays limited even if its IP changes.
  const cookieMatch = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)c4t_cid=([a-f0-9]{16,40})/);
  const cid = cookieMatch ? cookieMatch[1] : randomBytes(12).toString('hex');
  const setCookie =
    'c4t_cid=' + cid + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000' + (url.protocol === 'https:' ? '; Secure' : '');
  try {
    const ipOk = await checkRateLimit('ip-' + ipHash);
    const cidOk = await checkRateLimit('cid-' + hashIp(cid));
    if (!ipOk || !cidOk) {
      return json({ error: 'You are commenting too fast. Try again in a few minutes.' }, 429, { 'Set-Cookie': setCookie });
    }
  } catch {
    // If the rate limit store fails, still accept the comment.
  }

  const hate = checkHateSpeech(name + '\n' + body);
  const comment: StoredComment = {
    id: newCommentId(),
    slug,
    name,
    body,
    createdAt: new Date().toISOString(),
    status: hate.flagged ? 'held' : 'approved',
    ipHash,
  };

  try {
    if (hate.flagged) {
      comment.flags = hate.matches;
      comment.issueUrl = await openReviewIssue(comment, url.origin);
    }
    await saveComment(comment);
  } catch {
    return json({ error: 'Your comment could not be saved. Try again.' }, 500);
  }

  if (hate.flagged) {
    return json({
      ok: true,
      status: 'held',
      message: 'Thanks. Your comment is waiting for a quick review before it shows up.',
    }, 200, { 'Set-Cookie': setCookie });
  }
  return json({ ok: true, status: 'approved', comment: toPublic(comment) }, 200, { 'Set-Cookie': setCookie });
};

async function openReviewIssue(comment: StoredComment, origin: string): Promise<string | undefined> {
  const token = process.env.GITHUB_SUBMISSIONS_TOKEN;
  const repo = process.env.GITHUB_SUBMISSIONS_REPO || 'tristan859/4thand10';
  if (!token) return undefined;

  const quote = (s: string) => s.split('\n').map((l) => '> ' + l).join('\n');
  const body = [
    'A comment was held by the hate speech filter and needs review.',
    '',
    '**Article:** ' + origin + '/articles/' + comment.slug,
    '**Name:** ' + comment.name,
    '**Posted:** ' + comment.createdAt,
    '**Comment ID:** ' + comment.id,
    '',
    '**Comment:**',
    quote(comment.body),
    '',
    'To approve or reject it, open ' + origin + '/admin/comments and enter the admin token.',
    'Closing this issue does not change the comment.',
  ].join('\n');

  const payload = {
    title: 'Held comment on ' + comment.slug + ' from ' + comment.name,
    body,
    labels: ['comment-review'],
  };
  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': '4thand10-comments',
  };
  try {
    let res = await fetch('https://api.github.com/repos/' + repo + '/issues', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.status === 422) {
      res = await fetch('https://api.github.com/repos/' + repo + '/issues', {
        method: 'POST',
        headers,
        body: JSON.stringify({ title: payload.title, body: payload.body }),
      });
    }
    if (!res.ok) return undefined;
    const out = (await res.json()) as { html_url?: string };
    return out.html_url;
  } catch {
    return undefined;
  }
}
