import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    sport: z.enum(['cfb', 'nfl', 'nba', 'reality']).optional(),
    tags: z.array(z.string()).default([]),
    author: z.union([z.string(), z.array(z.string()).min(1)]),
    draft: z.boolean().default(false),
    heroImage: z.string().optional(),
    featured: z.boolean().default(false),
    // Public path (/audio/slug.m4a) or a public URL. Unpublished clips stay in the private Blob store.
    audio: z.string().optional(),
    audioTitle: z.string().optional(),
  }),
});

export const collections = { posts };
