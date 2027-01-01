import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    // Optional search and social description. Used for meta, og and twitter descriptions only.
    // The visible lede and story cards keep showing description.
    seoDescription: z.string().optional(),
    // Optional date of a meaningful edit, used as dateModified in structured data.
    updated: z.coerce.date().optional(),
    sport: z.enum(['cfb', 'nfl', 'nba', 'mlb', 'reality']).optional(),
    tags: z.array(z.string()).default([]),
    author: z.union([z.string(), z.array(z.string()).min(1)]),
    draft: z.boolean().default(false),
    heroImage: z.string().optional(),
    // Focus used to crop heroImage to 16:9. Omitted means the default smart attention crop.
    // "x,y" is a focal point in percentages (0 to 100). See docs/thumbnails.md.
    heroFocus: z.union([
      z.enum(['attention', 'entropy', 'center', 'top', 'bottom', 'left', 'right']),
      z.string().regex(/^\d+(?:\.\d+)?,\d+(?:\.\d+)?$/).refine(
        (v) => v.split(',').every((n) => Number(n) >= 0 && Number(n) <= 100),
        'Focus percentages must be between 0 and 100.',
      ),
    ]).optional(),
    heroAlt: z.string().optional(),
    // Optional thumbnail shown only on article listing cards, never as the article header.
    listingThumbnail: z.string().optional(),
    listingThumbnailAlt: z.string().optional(),
    listingThumbnailCredit: z.string().optional(),
    listingThumbnailCreditUrl: z.string().url().optional(),
    featured: z.boolean().default(false),
    // Public path (/audio/slug.m4a) or a public URL. Unpublished clips stay in the private Blob store.
    audio: z.string().optional(),
    audioTitle: z.string().optional(),
    // Short note shown right under the player, such as a language warning.
    audioNote: z.string().optional(),
  }),
});

// Podcast episodes. One Markdown file per episode; the body is the show notes.
// Add a new episode: drop the MP3 in public/podcast/, add a file here, and
// optionally a timestamped transcript at src/content/transcripts/<same name>.txt.
const episodes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/episodes' }),
  schema: z.object({
    number: z.number().int().positive(),
    title: z.string(),
    date: z.coerce.date(),
    // Short summary. Used on the podcast page, in meta tags and in the feed.
    description: z.string(),
    // Optional search and social description for the episode page. The visible lede keeps description.
    seoDescription: z.string().optional(),
    hosts: z.array(z.string()).min(1),
    // Public path (/podcast/file.mp3) or a full URL.
    audio: z.string(),
    // Exact file size in bytes and length in seconds, for the RSS enclosure.
    audioBytes: z.number().int().positive(),
    duration: z.number().int().positive(),
    explicit: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts, episodes };
