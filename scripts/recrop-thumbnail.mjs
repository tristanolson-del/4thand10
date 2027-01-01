// Re-crop a thumbnail from its saved original.
// Usage: node scripts/recrop-thumbnail.mjs <post-slug> [--focus <value>]
// Without --focus, keeps the post's heroFocus, or uses attention.
import { readFile } from 'node:fs/promises';
import { paths, parseArgs, exists, prepareOriginal, findPost, saveThumbnail, fail } from './lib/thumbnail.mjs';

const usage = 'node scripts/recrop-thumbnail.mjs <post-slug> [--focus <value>]';
try {
  const { positional: [slug], focus: requested } = parseArgs(process.argv.slice(2), 1);
  const p = paths(slug);
  const post = await findPost(slug);
  if (!post) throw new Error('No post found for ' + slug + '. Create the post first or use scripts/optimize-thumbnail.mjs.');
  let original;
  if (await exists(p.original)) {
    original = await readFile(p.original);
  } else if (await exists(p.output)) {
    // Older thumbnails may not have a separate original saved yet.
    console.error('No saved original. Saving the current thumbnail as the starting image.');
    original = await prepareOriginal(p.output);
  } else {
    throw new Error('No original or thumbnail found for ' + slug + '.');
  }
  await saveThumbnail(slug, original, requested ?? post.focus ?? 'attention', post);
} catch (error) {
  fail(error, usage);
}
