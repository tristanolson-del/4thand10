import { getCollection } from 'astro:content';
import { OGImageRoute } from 'astro-og-canvas';
import { site } from '../../data/site';
import { postSlug, postSport } from '../../lib/posts';

const published = (await getCollection('posts', ({ data }) => !data.draft)).map((post) => {
  const sport = postSport(post);
  return [
    postSlug(post),
    {
      title: post.data.title,
      description: sport ? `${sport.label} · ${post.data.description}` : post.data.description,
    },
  ] as const;
});

const pages = {
  default: {
    title: site.name,
    description: site.description,
  },
  ...Object.fromEntries(published),
};

export const { getStaticPaths, GET } = await OGImageRoute({
  pages,
  getImageOptions: (_path, page) => ({
    title: page.title,
    description: page.description,
    bgGradient: [[11, 11, 12]],
    border: { color: [242, 193, 77], width: 14, side: 'block-start' },
    padding: 72,
    fonts: [
      './src/assets/fonts/Oswald-SemiBold.ttf',
      './src/assets/fonts/Geist-Regular.ttf',
    ],
    font: {
      title: {
        color: [244, 244, 245],
        size: 76,
        lineHeight: 1.05,
        families: ['Oswald'],
        weight: 'SemiBold',
      },
      description: {
        color: [161, 161, 170],
        size: 32,
        lineHeight: 1.3,
        families: ['Geist'],
      },
    },
  }),
});
