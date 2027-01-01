export const TOPICS = [
  'College Football',
  'NFL',
  'NBA',
  'MLB',
  'Reality TV',
  'Other',
] as const;

export type Topic = (typeof TOPICS)[number];

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
export const MAX_RECORDING_MS = 10 * 60 * 1000;
export const AUDIO_TYPE_ERROR =
  'That clip has to be an MP3, M4A, WAV, AAC, OGG, or WebM file under 25 MB.';
export const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.wav', '.aac', '.ogg', '.webm'] as const;
export const AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/x-mp4',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/aac',
  'audio/x-aac',
  'audio/ogg',
  'audio/vorbis',
  'audio/opus',
  'application/ogg',
  'audio/webm',
  'video/webm',
] as const;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPE_ERROR = 'That thumbnail has to be a JPG, PNG, or WebP image.';
export const IMAGE_SIZE_ERROR = 'That thumbnail is too big. Keep it under 10 MB, or pick a smaller image.';
export const IMAGE_UPLOAD_ERROR = 'That thumbnail did not finish uploading. Try again.';
export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Client uploads for thumbnails live under this private prefix. */
export const IMAGE_PATH_PREFIX = 'thumbnails/';

export type ValidSubmission = {
  name: string;
  email: string;
  topic: Topic;
  headline: string;
  subhead: string;
  body: string;
  link: string;
  audio: AudioAttachment | null;
  image: ImageAttachment | null;
};

export type ImageAttachment = {
  url: string;
  pathname: string;
  contentType: string;
  size: number;
  originalName: string;
};

export type AudioAttachment = {
  url: string;
  pathname: string;
  contentType: string;
  size: number;
  originalName: string;
};

export type ParseResult =
  | { ok: true; spam: true }
  | { ok: true; spam: false; data: ValidSubmission }
  | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/[^\s]+$/i;

const LIMITS = {
  name: { min: 2, max: 80 },
  email: { min: 5, max: 200 },
  headline: { min: 3, max: 200 },
  subhead: { max: 240 },
  body: { min: 20, max: 50_000 },
  link: { max: 500 },
};

function asString(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function asBool(value: unknown): boolean {
  if (value === true || value === 'true' || value === 'on' || value === '1') return true;
  if (Array.isArray(value)) return value.some(asBool);
  return false;
}

export function isTopic(value: string): value is Topic {
  return (TOPICS as readonly string[]).includes(value);
}

export function audioExtension(filename: string): (typeof AUDIO_EXTENSIONS)[number] | null {
  const lower = filename.trim().toLowerCase();
  const match = AUDIO_EXTENSIONS.find((ext) => lower.endsWith(ext));
  return match ?? null;
}

export function normalizeAudioMime(mime: string): string {
  return mime.trim().toLowerCase().split(';', 1)[0] ?? '';
}

export function isAllowedAudioType(mime: string, filename: string): boolean {
  const ext = audioExtension(filename);
  if (!ext) return false;
  const type = normalizeAudioMime(mime);
  if (!type || type === 'application/octet-stream') return true;
  return (AUDIO_MIME_TYPES as readonly string[]).includes(type);
}

export function audioMimeFromSrc(src: string): string | undefined {
  const ext = audioExtension(src.split('?')[0] ?? src);
  switch (ext) {
    case '.mp3':
      return 'audio/mpeg';
    case '.m4a':
      return 'audio/mp4';
    case '.wav':
      return 'audio/wav';
    case '.aac':
      return 'audio/aac';
    case '.ogg':
      return 'audio/ogg';
    case '.webm':
      return 'audio/webm';
    default:
      return undefined;
  }
}

export function recordedAudioFilename(mime: string): string {
  const type = normalizeAudioMime(mime);
  if (type === 'audio/mp4' || type === 'audio/x-m4a' || type === 'audio/m4a' || type === 'audio/x-mp4') {
    return 'take.m4a';
  }
  if (type === 'audio/ogg' || type === 'audio/vorbis' || type === 'audio/opus' || type === 'application/ogg') {
    return 'take.ogg';
  }
  if (type === 'audio/wav' || type === 'audio/wave' || type === 'audio/x-wav') {
    return 'take.wav';
  }
  if (type === 'audio/mpeg' || type === 'audio/mp3') return 'take.mp3';
  if (type === 'audio/aac' || type === 'audio/x-aac') return 'take.aac';
  return 'take.webm';
}

export function cleanAudioMime(mime: string): string {
  const type = normalizeAudioMime(mime);
  if (type === 'video/webm') return 'audio/webm';
  return type || 'audio/webm';
}

export function imageExtension(filename: string): (typeof IMAGE_EXTENSIONS)[number] | null {
  const lower = filename.trim().toLowerCase().split('?', 1)[0] ?? '';
  const match = IMAGE_EXTENSIONS.find((ext) => lower.endsWith(ext));
  return match ?? null;
}

export function isAllowedImageType(mime: string, filename: string): boolean {
  if (!imageExtension(filename)) return false;
  const type = normalizeAudioMime(mime);
  if (!type || type === 'application/octet-stream') return true;
  return (IMAGE_MIME_TYPES as readonly string[]).includes(type);
}

export type ImageKind = 'image/jpeg' | 'image/png' | 'image/webp';

/** Identify a JPG, PNG, or WebP file from its first bytes, ignoring the claimed type. */
export function sniffImageType(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function imageKindExtension(kind: ImageKind): string {
  return kind === 'image/png' ? '.png' : kind === 'image/webp' ? '.webp' : '.jpg';
}

/** Only thumbnails/... paths with an allowed image extension and no traversal. */
export function isThumbnailPathname(pathname: string): boolean {
  if (!pathname.startsWith(IMAGE_PATH_PREFIX)) return false;
  const rest = pathname.slice(IMAGE_PATH_PREFIX.length);
  if (!rest || rest.includes('/') || rest.includes('\\') || rest.includes('..')) return false;
  if (!/^[A-Za-z0-9._()\- ]+$/.test(rest)) return false;
  return imageExtension(rest) !== null;
}

export function blobImageClientUploadOptions(pathname: string) {
  if (!isThumbnailPathname(pathname)) {
    throw new Error(IMAGE_TYPE_ERROR);
  }
  return {
    allowedContentTypes: [...IMAGE_MIME_TYPES],
    maximumSizeInBytes: MAX_IMAGE_BYTES,
    addRandomSuffix: true,
    validUntil: Date.now() + 10 * 60 * 1000,
    access: 'private' as const,
  };
}

/** Site path that streams a private thumbnail for reviewers. */
export function thumbnailReviewPath(pathname: string): string {
  return `/api/submission-image?path=${encodeURIComponent(pathname)}`;
}

export function blobClientUploadOptions(pathname: string) {
  const ext = audioExtension(pathname);
  if (!ext) {
    throw new Error(AUDIO_TYPE_ERROR);
  }
  return {
    allowedContentTypes: [...AUDIO_MIME_TYPES],
    maximumSizeInBytes: MAX_AUDIO_BYTES,
    addRandomSuffix: true,
    validUntil: Date.now() + 10 * 60 * 1000,
    access: 'private' as const,
  };
}

function parseAudioMeta(raw: Record<string, unknown>): { ok: true; audio: AudioAttachment | null } | { ok: false; error: string } {
  const url = asString(raw.audioUrl);
  const pathname = asString(raw.audioPathname);
  const contentType = asString(raw.audioContentType);
  const originalName = asString(raw.audioOriginalName) || pathname || 'clip';
  const sizeRaw = raw.audioSize;
  const size =
    typeof sizeRaw === 'number'
      ? sizeRaw
      : typeof sizeRaw === 'string' && sizeRaw
        ? Number(sizeRaw)
        : 0;

  if (!url && !pathname) return { ok: true, audio: null };

  if (!url || !URL_RE.test(url)) {
    return { ok: false, error: 'That audio clip did not finish uploading. Try again.' };
  }

  let host = '';
  try {
    host = new URL(url).hostname;
  } catch {
    return { ok: false, error: 'That audio clip did not finish uploading. Try again.' };
  }

  const allowedHost = host.endsWith('.blob.vercel-storage.com') || host === 'blob.vercel-storage.com';
  if (!allowedHost) {
    return { ok: false, error: 'That audio clip did not finish uploading. Try again.' };
  }

  if (!isAllowedAudioType(contentType, originalName) && !isAllowedAudioType(contentType, pathname || originalName)) {
    return { ok: false, error: AUDIO_TYPE_ERROR };
  }
  if (!Number.isFinite(size) || size <= 0 || size > MAX_AUDIO_BYTES) {
    return { ok: false, error: AUDIO_TYPE_ERROR };
  }

  return {
    ok: true,
    audio: { url, pathname, contentType, size, originalName },
  };
}

function parseImageMeta(raw: Record<string, unknown>): { ok: true; image: ImageAttachment | null } | { ok: false; error: string } {
  const url = asString(raw.imageUrl);
  const pathname = asString(raw.imagePathname);
  const contentType = asString(raw.imageContentType);
  const originalName = asString(raw.imageOriginalName) || pathname || 'thumbnail';
  const sizeRaw = raw.imageSize;
  const size =
    typeof sizeRaw === 'number'
      ? sizeRaw
      : typeof sizeRaw === 'string' && sizeRaw
        ? Number(sizeRaw)
        : 0;

  if (!url && !pathname) return { ok: true, image: null };

  if (!url || !URL_RE.test(url) || !pathname || !isThumbnailPathname(pathname)) {
    return { ok: false, error: IMAGE_UPLOAD_ERROR };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: IMAGE_UPLOAD_ERROR };
  }
  const host = parsed.hostname;
  const allowedHost = host.endsWith('.blob.vercel-storage.com') || host === 'blob.vercel-storage.com';
  if (!allowedHost) return { ok: false, error: IMAGE_UPLOAD_ERROR };
  // The URL must point at the same object as the pathname.
  let urlPath = parsed.pathname;
  try {
    urlPath = decodeURIComponent(urlPath);
  } catch {
    return { ok: false, error: IMAGE_UPLOAD_ERROR };
  }
  if (urlPath.replace(/^\//, '') !== pathname) return { ok: false, error: IMAGE_UPLOAD_ERROR };

  if (!isAllowedImageType(contentType, pathname)) {
    return { ok: false, error: IMAGE_TYPE_ERROR };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: IMAGE_UPLOAD_ERROR };
  }
  if (size > MAX_IMAGE_BYTES) {
    return { ok: false, error: IMAGE_SIZE_ERROR };
  }

  return { ok: true, image: { url, pathname, contentType, size, originalName } };
}

export function parseSubmission(raw: Record<string, unknown>): ParseResult {
  const honeypot = asString(raw.company ?? raw.website ?? raw.honeypot);
  if (honeypot.length > 0) {
    return { ok: true, spam: true };
  }

  const name = asString(raw.name);
  const email = asString(raw.email).toLowerCase();
  const topic = asString(raw.topic);
  const headline = asString(raw.headline);
  const subhead = asString(raw.subhead ?? raw.subheadline);
  const body = asString(raw.body);
  const link = asString(raw.link);
  const original = asBool(raw.original);

  if (name.length < LIMITS.name.min || name.length > LIMITS.name.max) {
    return { ok: false, error: 'Add your name so we know who to credit.' };
  }
  if (email.length < LIMITS.email.min || email.length > LIMITS.email.max || !EMAIL_RE.test(email)) {
    return { ok: false, error: 'Add a real email so we can reach you.' };
  }
  if (!isTopic(topic)) {
    return { ok: false, error: 'Pick a team or topic from the list.' };
  }
  if (headline.length < LIMITS.headline.min || headline.length > LIMITS.headline.max) {
    return { ok: false, error: 'Add a headline for the piece.' };
  }
  if (subhead.length > LIMITS.subhead.max) {
    return { ok: false, error: 'That subhead is too long. Keep it under 240 characters.' };
  }
  if (body.length < LIMITS.body.min) {
    return {
      ok: false,
      error: 'Paste your article, or a real start of it, in the article field.',
    };
  }
  if (body.length > LIMITS.body.max) {
    return {
      ok: false,
      error: 'That article is too long to send in one go. Trim it or use a Google Doc link and a shorter excerpt.',
    };
  }
  if (link) {
    if (link.length > LIMITS.link.max || !URL_RE.test(link)) {
      return { ok: false, error: 'That link needs to start with http:// or https://.' };
    }
  }
  if (!original) {
    return { ok: false, error: 'Confirm this is your original work before sending.' };
  }

  const audioResult = parseAudioMeta(raw);
  if (!audioResult.ok) return audioResult;

  const imageResult = parseImageMeta(raw);
  if (!imageResult.ok) return imageResult;

  return {
    ok: true,
    spam: false,
    data: {
      name,
      email,
      topic,
      headline,
      subhead,
      body,
      link,
      audio: audioResult.audio,
      image: imageResult.image,
    },
  };
}

export function issueTitle(data: ValidSubmission): string {
  const title = `[${data.topic}] ${data.headline}`;
  return title.length > 200 ? title.slice(0, 200) : title;
}

export function issueBody(
  data: ValidSubmission,
  submittedAt: string,
  options: { siteOrigin?: string; image?: ImageAttachment | null } = {},
): string {
  const fields = [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Team or topic: ${data.topic}`,
    `Headline: ${data.headline}`,
    data.subhead ? `Subhead: ${data.subhead}` : 'Subhead: (none)',
    data.link ? `Link: ${data.link}` : 'Link: (none)',
    'Original work: yes',
    `Submitted: ${submittedAt}`,
  ];

  if (data.audio) {
    fields.push(
      `Audio: ${data.audio.originalName}`,
      `Audio URL: ${data.audio.url}`,
      `Audio path: ${data.audio.pathname || '(none)'}`,
      `Audio type: ${data.audio.contentType || '(unknown)'}`,
      `Audio size: ${data.audio.size} bytes`,
      'Audio note: This clip is in the private Blob store. Before publishing, copy it into public/audio/ and set the post audio field to that public path. If the clip is WebM, convert it to MP3 or M4A with ffmpeg first so it plays in Safari.',
    );
  } else {
    fields.push('Audio: (none)');
  }

  const image = options.image === undefined ? data.image : options.image;
  if (image) {
    const origin = (options.siteOrigin || 'https://4thand10.com').replace(/\/$/, '');
    const reviewUrl = `${origin}${thumbnailReviewPath(image.pathname)}`;
    const safeName = image.originalName.replace(/[\[\]()<>]/g, '');
    fields.push(
      `Thumbnail: ${safeName}`,
      `Thumbnail link: ${reviewUrl}`,
      `Thumbnail path: ${image.pathname}`,
      `Thumbnail type: ${image.contentType || '(unknown)'}`,
      `Thumbnail size: ${image.size} bytes`,
      'Thumbnail note: This image is in the private Blob store under thumbnails/. To use it, download it from the link above and run node scripts/optimize-thumbnail.mjs <downloaded image> <post-slug> to create the automatic 16:9 crop. Set the post heroImage field to the printed path, for example /images/thumbnails/slug.jpg, and commit both the thumbnail and its saved original. See docs/thumbnails.md. No approval from Tristan is needed for the thumbnail crop.',
      '',
      `![Thumbnail: ${safeName}](${reviewUrl})`,
    );
  } else {
    fields.push('Thumbnail: (none)');
  }

  const safeBody = data.body.replace(/```/g, "'''");

  return [
    'New article submission from the 4thand10.com/submit form.',
    '',
    fields.join('\n'),
    '',
    'Article',
    '-------',
    safeBody,
  ].join('\n');
}

export function isAllowedSubmitOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (url.hostname === '4thand10.com' || url.hostname === 'www.4thand10.com') return true;
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
    if (url.hostname.endsWith('.vercel.app')) return true;
    return false;
  } catch {
    return false;
  }
}

export function formFieldsFromFormData(form: FormData): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }
  return raw;
}
