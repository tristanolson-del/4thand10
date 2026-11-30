import rss from '@astrojs/rss';
import { site } from '../data/site';
import { getPublishedPosts, postAuthorName, postPath } from '../lib/posts';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();
  return rss({
    title: site.name,
    description: site.description,
    site: site.url,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: postPath(post),
      author: postAuthorName(post),
    })),
    customData: `<language>en-us</language>`,
    trailingSlash: false,
  });
}
