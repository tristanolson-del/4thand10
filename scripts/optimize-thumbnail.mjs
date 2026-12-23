// Make a web sized thumbnail for a post's heroImage.
// Usage: node scripts/optimize-thumbnail.mjs <input image> <post-slug>
// Writes public/images/thumbnails/<post-slug>.jpg (max 1600 px wide, mozjpeg)
// and prints the heroImage path to put in the post frontmatter.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const [input, slug] = process.argv.slice(2);
if (!input || !slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('Usage: node scripts/optimize-thumbnail.mjs <input image> <post-slug>');
  process.exit(1);
}
const outDir = path.join(process.cwd(), 'public', 'images', 'thumbnails');
await mkdir(outDir, { recursive: true });
const out = path.join(outDir, `${slug}.jpg`);
const info = await sharp(input)
  .rotate()
  .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
  .flatten({ background: '#ffffff' })
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(out);
console.log(`heroImage: /images/thumbnails/${slug}.jpg`);
console.log(`${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
