import { del, get, list, put } from '@vercel/blob';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Comment storage. Uses the site's existing private Vercel Blob store
// (BLOB_READ_WRITE_TOKEN, already on the project) under the comments/ prefix.
// In local dev without a Blob token, comments are kept in .comments-dev/.

export type CommentStatus = 'approved' | 'held';

export interface StoredComment {
  id: string;
  slug: string;
  name: string;
  body: string;
  createdAt: string;
  status: CommentStatus;
  flags?: string[];
  issueUrl?: string;
  ipHash?: string;
}

export interface PublicComment {
  id: string;
  name: string;
  body: string;
  createdAt: string;
}

export const MAX_NAME = 40;
export const MAX_BODY = 1000;
export const MIN_BODY = 2;
export const RATE_LIMIT_COUNT = 5;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

const PREFIX = 'comments/';
const LOCAL_DIR = path.resolve('.comments-dev');

function useBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function storageConfigured(): boolean {
  return useBlob() || import.meta.env.DEV;
}

function commentPath(c: Pick<StoredComment, 'id' | 'slug' | 'status'>): string {
  return PREFIX + c.status + '/' + c.slug + '/' + c.id + '.json';
}

async function writeJson(pathname: string, data: unknown): Promise<void> {
  const body = JSON.stringify(data);
  if (useBlob()) {
    await put(pathname, body, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    });
    return;
  }
  const file = path.join(LOCAL_DIR, pathname);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

async function readJson<T>(pathname: string): Promise<T | null> {
  if (useBlob()) {
    const result = await get(pathname, { access: 'private', useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await new Response(result.stream).text();
    try {
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }
  try {
    return JSON.parse(await readFile(path.join(LOCAL_DIR, pathname), 'utf8')) as T;
  } catch {
    return null;
  }
}

async function listPaths(prefix: string): Promise<string[]> {
  if (useBlob()) {
    const out: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const b of page.blobs) out.push(b.pathname);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  }
  const root = path.join(LOCAL_DIR, prefix);
  const out: string[] = [];
  async function walk(dir: string) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else out.push(path.relative(LOCAL_DIR, full));
    }
  }
  await walk(root);
  return out;
}

async function removePath(pathname: string): Promise<void> {
  if (useBlob()) {
    await del(pathname);
    return;
  }
  await rm(path.join(LOCAL_DIR, pathname), { force: true });
}

async function readMany(paths: string[]): Promise<StoredComment[]> {
  const items = await Promise.all(paths.filter((p) => p.endsWith('.json')).map((p) => readJson<StoredComment>(p)));
  return items.filter((c): c is StoredComment => Boolean(c && c.id));
}

export function newCommentId(): string {
  return Date.now().toString(36) + randomBytes(5).toString('hex');
}

export async function saveComment(c: StoredComment): Promise<void> {
  await writeJson(commentPath(c), c);
}

export async function listApproved(slug: string): Promise<StoredComment[]> {
  const paths = await listPaths(PREFIX + 'approved/' + slug + '/');
  const items = await readMany(paths);
  // Newest first.
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listAll(status: CommentStatus): Promise<StoredComment[]> {
  const paths = await listPaths(PREFIX + status + '/');
  const items = await readMany(paths);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const ID_RE = /^[a-z0-9]{6,40}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,160}$/;

export function isValidId(id: string): boolean {
  return ID_RE.test(id);
}
export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

export async function findComment(status: CommentStatus, slug: string, id: string): Promise<StoredComment | null> {
  if (!isValidId(id) || !isValidSlug(slug)) return null;
  return readJson<StoredComment>(commentPath({ id, slug, status }));
}

export async function deleteComment(c: StoredComment): Promise<void> {
  await removePath(commentPath(c));
}

export async function approveComment(c: StoredComment): Promise<StoredComment> {
  const approved: StoredComment = { ...c, status: 'approved' };
  await writeJson(commentPath(approved), approved);
  await removePath(commentPath(c));
  return approved;
}

export function toPublic(c: StoredComment): PublicComment {
  return { id: c.id, name: c.name, body: c.body, createdAt: c.createdAt };
}

// ---------- rate limiting ----------

interface RateRecord {
  hits: number[];
}

export function hashIp(ip: string): string {
  const salt = process.env.COMMENTS_ADMIN_TOKEN || 'comments';
  return createHash('sha256').update(salt + ':' + ip).digest('hex').slice(0, 24);
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

/** Returns true when the request is allowed, and records it. */
export async function checkRateLimit(ipHash: string, now = Date.now()): Promise<boolean> {
  const pathname = PREFIX + 'rate/' + ipHash + '.json';
  const rec = (await readJson<RateRecord>(pathname)) ?? { hits: [] };
  const recent = rec.hits.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_COUNT) {
    if (recent.length !== rec.hits.length) await writeJson(pathname, { hits: recent });
    return false;
  }
  recent.push(now);
  await writeJson(pathname, { hits: recent });
  return true;
}

// ---------- admin auth ----------

export function adminConfigured(): boolean {
  return Boolean(process.env.COMMENTS_ADMIN_TOKEN);
}

export function adminTokenFromRequest(request: Request): string {
  const header = request.headers.get('authorization') ?? '';
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  const cookie = request.headers.get('cookie') ?? '';
  const m = cookie.match(/(?:^|;\s*)c4t_admin=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

export function isAdmin(request: Request): boolean {
  const expected = process.env.COMMENTS_ADMIN_TOKEN ?? '';
  const given = adminTokenFromRequest(request);
  if (!expected || !given) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

// ---------- text cleanup ----------

const TLDS = [
  'com', 'net', 'org', 'io', 'co', 'xyz', 'info', 'biz', 'ru', 'tv', 'app', 'ly', 'gg',
  'edu', 'gov', 'mil', 'int', 'us', 'uk', 'ca', 'de', 'fr', 'au', 'jp', 'cn', 'br', 'mx',
  'es', 'nl', 'ch', 'se', 'nz', 'ie', 'eu', 'cc', 'tk', 'ga', 'cf', 'gq', 'top',
  'online', 'site', 'shop', 'store', 'live', 'news', 'blog', 'club', 'vip', 'ai', 'dev', 'bet',
  'casino', 'link', 'click', 'fun', 'pro', 'mobi', 'name', 'gl', 'fm', 'ws', 'su', 'cn', 'hk', 'sg', 'kr', 'pl', 'pt', 'dk', 'fi', 'cz', 'gr', 'tr',
  'za', 'ae', 'sa', 'il', 'ar', 'cl', 'ph', 'th', 'vn', 'tw', 'sports',
  'football', 'fantasy', 'stream', 'video', 'watch', 'lol', 'icu', 'buzz', 'cyou', 'rest',
  'work', 'cloud', 'tech', 'space', 'website', 'page', 'one', 'world', 'today', 'media',
  'social', 'network', 'digital', 'agency', 'games', 'game', 'win', 'money', 'cash', 'loan',
].join('|');

export function containsLink(input: string): boolean {
  const text = input
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/[\u3002\uFF61\uFF0E]/g, '.')
    .toLowerCase();
  const patterns = [
    /https?:/,
    /\b(?:ftp|hxxps?):/,
    /:\/\//,
    /\bwww\./,
    /\b(?:javascript|mailto|data):/,
    /<\s*a\b[^>]*>/i,
    /\[[^\]]*\]\(\s*[^)]+\)/,
    new RegExp('[\\p{L}\\p{N}_-]+\\.(?:' + TLDS + ')(?![\\p{L}\\p{N}_-])', 'u'),
    // Bare domains with any other ending, when followed by a path.
    /[\p{L}\p{N}][\p{L}\p{N}-]*\.[a-z]{2,24}\/\S*/u,
    // IP address links.
    /\b\d{1,3}(?:\.\d{1,3}){3}\b/,
  ];
  return patterns.some((re) => re.test(text));
}

export function cleanText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}
