export const prerender = false;

import type { APIRoute } from 'astro';
import {
  adminConfigured,
  approveComment,
  deleteComment,
  findComment,
  isAdmin,
  listAll,
} from '../../lib/comments';

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

// POST { action: 'login', token } sets an HttpOnly cookie.
// GET lists held and approved comments.
// POST { action: 'approve' | 'reject' | 'delete', status, slug, id }
// POST { action: 'logout' }

export const GET: APIRoute = async ({ request }) => {
  if (!adminConfigured()) return json({ error: 'Admin token is not configured.' }, 503);
  if (!isAdmin(request)) return json({ error: 'Not authorized.' }, 401);
  const [held, approved] = await Promise.all([listAll('held'), listAll('approved')]);
  return json({ held, approved });
};

export const POST: APIRoute = async ({ request, url }) => {
  if (!adminConfigured()) return json({ error: 'Admin token is not configured.' }, 503);
  let data: Record<string, unknown>;
  try {
    data = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const action = String(data.action ?? '');
  const secure = url.protocol === 'https:' ? '; Secure' : '';

  if (action === 'login') {
    const token = String(data.token ?? '');
    const probe = new Request(url, { headers: { authorization: 'Bearer ' + token } });
    if (!isAdmin(probe)) return json({ error: 'Wrong token.' }, 401);
    return json({ ok: true }, 200, {
      'Set-Cookie': 'c4t_admin=' + encodeURIComponent(token) + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000' + secure,
    });
  }
  if (action === 'logout') {
    return json({ ok: true }, 200, { 'Set-Cookie': 'c4t_admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' + secure });
  }

  if (!isAdmin(request)) return json({ error: 'Not authorized.' }, 401);

  const slug = String(data.slug ?? '');
  const id = String(data.id ?? '');

  if (action === 'approve') {
    const c = await findComment('held', slug, id);
    if (!c) return json({ error: 'That held comment was not found.' }, 404);
    const approved = await approveComment(c);
    return json({ ok: true, comment: approved });
  }
  if (action === 'reject' || action === 'delete') {
    const status = action === 'reject' ? 'held' : data.status === 'held' ? 'held' : 'approved';
    const c = await findComment(status, slug, id);
    if (!c) return json({ error: 'That comment was not found.' }, 404);
    await deleteComment(c);
    return json({ ok: true });
  }
  return json({ error: 'Unknown action.' }, 400);
};
