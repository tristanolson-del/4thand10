import { getCollection, type CollectionEntry } from 'astro:content';
import { absoluteUrl } from '../data/site';

export type Episode = CollectionEntry<'episodes'>;

export const podcast = {
  title: 'The 4th and 10 Podcast',
  author: 'Tristan Olson and Mehdi Sianaki',
  ownerName: 'Tristan Olson',
  description:
    'Tristan Olson and Mehdi Sianaki bring you the 4th and 10 podcast, covering Oregon Ducks college football, the NFL, the NBA, MLB and reality TV. Real fans, real takes. Always going for it.',
  cover: '/podcast/4th-and-10-podcast-cover-3000.jpg',
  coverSmall: '/podcast/4th-and-10-podcast-cover-800.jpg',
  category: 'Sports',
  explicit: false,
  path: '/podcast',
  feedPath: '/podcast/rss.xml',
} as const;

const transcripts = import.meta.glob('../content/transcripts/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function episodeSlug(episode: Episode): string {
  return episode.id.replace(/\.md$/, '');
}

export function episodePath(episode: Episode): string {
  return `/podcast/${episodeSlug(episode)}`;
}

export function audioUrl(episode: Episode): string {
  return /^https?:\/\//.test(episode.data.audio) ? episode.data.audio : absoluteUrl(episode.data.audio);
}

export async function getPublishedEpisodes(): Promise<Episode[]> {
  const episodes = await getCollection('episodes', ({ data }) => !data.draft);
  return episodes.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || b.data.number - a.data.number);
}

export function episodeTranscript(episode: Episode): { time: string; text: string }[] | undefined {
  const raw = transcripts[`../content/transcripts/${episodeSlug(episode)}.txt`];
  if (!raw) return undefined;
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/);
      return match ? { time: match[1], text: match[2] } : { time: '', text: line };
    });
}

/** 1478 -> "24 min" */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

/** 1478 -> "00:24:38" for itunes:duration */
export function clockDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

export function audioType(path: string): string {
  if (/\.m4a$/i.test(path)) return 'audio/mp4';
  return 'audio/mpeg';
}
