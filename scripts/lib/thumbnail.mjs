import sharp from 'sharp';
import { mkdir, readFile, writeFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const NAMED = ['attention', 'entropy', 'center', 'top', 'bottom', 'left', 'right'];
export const FOCUS_HELP = 'Focus: attention (default), entropy, center, top, bottom, left, right, or "x,y" (percentages from 0 to 100)';

export async function exists(file) {
  try { await access(file); return true; } catch { return false; }
}

export function paths(slug) {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) throw new Error('Use a post slug made of lowercase letters, numbers, and hyphens.');
  return {
    original: path.join(ROOT, 'assets', 'thumbnail-originals', slug + '.jpg'),
    output: path.join(ROOT, 'public', 'images', 'thumbnails', slug + '.jpg'),
    heroImage: '/images/thumbnails/' + slug + '.jpg',
  };
}

export function normalizeFocus(value = 'attention') {
  const v = String(value).trim().toLowerCase();
  if (v === 'centre') return 'center';
  if (NAMED.includes(v)) return v;
  const m = v.match(/^(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)$/);
  if (m && Number(m[1]) <= 100 && Number(m[2]) <= 100) return Number(m[1]) + ',' + Number(m[2]);
  throw new Error('Invalid focus "' + value + '". ' + FOCUS_HELP);
}

export function parseArgs(args, positionalCount) {
  const positional = [];
  let focus;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--focus' || a.startsWith('--focus=')) {
      if (focus !== undefined) throw new Error('Specify --focus only once.');
      focus = a === '--focus' ? args[++i] : a.slice('--focus='.length);
      if (focus === undefined || focus === '') throw new Error('--focus needs a value. ' + FOCUS_HELP);
    } else if (a.startsWith('--')) {
      throw new Error('Unknown option: ' + a);
    } else {
      positional.push(a);
    }
  }
  if (positional.length !== positionalCount || positional.some(p => !p)) throw new Error('Missing or extra arguments.');
  return { positional, focus: focus === undefined ? undefined : normalizeFocus(focus) };
}

export async function prepareOriginal(input) {
  const bytes = await readFile(input);
  return sharp(bytes)
    .rotate()
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}

export async function cropThumbnail(original, focus = 'attention') {
  focus = normalizeFocus(focus);
  const { width, height } = await sharp(original).metadata();
  if (!width || !height) throw new Error('Could not read image dimensions.');

  let cropWidth = width;
  let cropHeight = height;
  if (width / height > 16 / 9) cropWidth = Math.max(1, Math.min(width, Math.round(height * 16 / 9)));
  else cropHeight = Math.max(1, Math.min(height, Math.round(width * 9 / 16)));

  const large = cropWidth > 1600 || cropHeight > 900;
  const outWidth = large ? 1600 : cropWidth;
  const outHeight = large ? 900 : cropHeight;

  let pipeline = sharp(original);
  if (focus === 'attention' || focus === 'entropy') {
    pipeline = pipeline.resize(outWidth, outHeight, {
      fit: 'cover',
      position: sharp.strategy[focus],
      withoutEnlargement: true,
    });
  } else {
    let x = 50, y = 50;
    if (focus === 'top') y = 0;
    if (focus === 'bottom') y = 100;
    if (focus === 'left') x = 0;
    if (focus === 'right') x = 100;
    if (focus.includes(',')) [x, y] = focus.split(',').map(Number);
    const clamp = (n, max) => Math.max(0, Math.min(max, Math.round(n)));
    const left = clamp(width * x / 100 - cropWidth / 2, width - cropWidth);
    const top = clamp(height * y / 100 - cropHeight / 2, height - cropHeight);
    pipeline = pipeline.extract({ left, top, width: cropWidth, height: cropHeight });
    if (large) pipeline = pipeline.resize(outWidth, outHeight, { fit: 'cover', withoutEnlargement: true });
  }
  const { data, info } = await pipeline
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  return { data, info };
}

export async function findPost(slug) {
  const dir = path.join(ROOT, 'src', 'content', 'posts');
  const p = paths(slug);
  const entries = await readdir(dir, { recursive: true });
  const matches = [];
  for (const entry of entries) {
    if (!/\.mdx?$/.test(entry)) continue;
    const file = path.join(dir, entry);
    const text = await readFile(file, 'utf8');
    const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!fm) continue;
    const hero = fm[1].match(/^heroImage:[ \t]*["']?([^"'\r\n#]+)/m)?.[1]?.trim();
    const named = entry.replace(/\.mdx?$/, '') === slug;
    if (hero === p.heroImage || (named && !hero)) {
      const raw = fm[1].match(/^heroFocus:[ \t]*["']?([^"'\r\n#]+)/m)?.[1]?.trim();
      matches.push({ file, text, fm, focus: raw ? normalizeFocus(raw) : undefined, hero });
    } else if (named) {
      matches.push({ file, text, fm, differentImage: true, hero });
    }
  }
  if (matches.length > 1) throw new Error('Multiple posts match thumbnail ' + slug + '.');
  const post = matches[0];
  if (post?.differentImage) throw new Error('Post ' + slug + ' uses a different heroImage: ' + post.hero);
  return post;
}

export function preparePostUpdate(post, focus) {
  if (!post) return null;
  const front = post.fm[0];
  const eol = front.includes('\r\n') ? '\r\n' : '\n';
  let body = front.replace(/^heroFocus:[^\r\n]*(?:\r?\n|$)/m, '');
  if (focus !== 'attention') {
    const line = 'heroFocus: "' + focus + '"' + eol;
    if (/^heroImage:[^\r\n]*\r?\n/m.test(body)) {
      body = body.replace(/^heroImage:[^\r\n]*\r?\n/m, match => match + line);
    } else {
      body = body.replace(/^---\r?\n/, match => match + line);
    }
  }
  return body + post.text.slice(front.length);
}

export async function saveThumbnail(slug, original, focus, post) {
  const p = paths(slug);
  const { data, info } = await cropThumbnail(original, focus);
  const updatedPost = preparePostUpdate(post, focus);
  await mkdir(path.dirname(p.original), { recursive: true });
  await mkdir(path.dirname(p.output), { recursive: true });
  // Preserve the saved original byte for byte when re-cropping.
  if (!(await exists(p.original)) || !(await readFile(p.original)).equals(original)) {
    await writeFile(p.original, original);
  }
  await writeFile(p.output, data);
  if (post && updatedPost !== post.text) await writeFile(post.file, updatedPost);
  console.log('heroImage: ' + p.heroImage);
  console.log('focus: ' + focus);
  console.log(info.width + 'x' + info.height + ', ' + Math.round(info.size / 1024) + ' KB');
  console.log('original: ' + path.relative(ROOT, p.original));
  if (!post && focus !== 'attention') console.log('Add to the post frontmatter: heroFocus: "' + focus + '"');
}

export function fail(error, usage) {
  console.error(error.message);
  console.error('Usage: ' + usage);
  console.error(FOCUS_HELP);
  process.exitCode = 1;
}
