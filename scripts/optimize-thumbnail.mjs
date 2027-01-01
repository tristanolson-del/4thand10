// Make a 16:9 thumbnail for a post's heroImage and keep the full image for re-cropping.
// Usage: node scripts/optimize-thumbnail.mjs <input image> <post-slug> [--focus <value>]
import path from 'node:path';
import { realpath, readFile } from 'node:fs/promises';
import { paths, parseArgs, exists, prepareOriginal, findPost, saveThumbnail, fail } from './lib/thumbnail.mjs';

const usage = 'node scripts/optimize-thumbnail.mjs <input image> <post-slug> [--focus <value>]';
try {
  const { positional: [input, slug], focus = 'attention' } = parseArgs(process.argv.slice(2), 2);
  const p = paths(slug);
  const actual = await realpath(path.resolve(input));
  const same = async file => (await exists(file)) && (await realpath(file)) === actual;
  let original;
  if (await same(p.original)) {
    original = await readFile(p.original);
  } else {
    if ((await same(p.output)) && (await exists(p.original))) {
      throw new Error('This is the published crop. Use scripts/recrop-thumbnail.mjs to crop from the saved original.');
    }
    original = await prepareOriginal(actual);
  }
  const post = await findPost(slug);
  await saveThumbnail(slug, original, focus, post);
} catch (error) {
  fail(error, usage);
}
