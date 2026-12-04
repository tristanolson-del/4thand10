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

export type ValidSubmission = {
  name: string;
  email: string;
  topic: Topic;
  headline: string;
  subhead: string;
  body: string;
  link: string;
  audio: AudioAttachment | null;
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

  return {
    ok: true,
    spam: false,
    data: { name, email, topic, headline, subhead, body, link, audio: audioResult.audio },
  };
}

export function issueTitle(data: ValidSubmission): string {
  const title = `[${data.topic}] ${data.headline}`;
  return title.length > 200 ? title.slice(0, 200) : title;
}

export function issueBody(data: ValidSubmission, submittedAt: string): string {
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
