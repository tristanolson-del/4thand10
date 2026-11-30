// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://4thand10.com',
  trailingSlash: 'never',
  integrations: [mdx(), sitemap()],
});
