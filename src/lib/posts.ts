import { getCollection, type CollectionEntry } from 'astro:content';
import { getAuthor, sportById, type SportId } from '../data/site';

export type Post = CollectionEntry<'posts'>;

export function postSlug(post: Post): string {
  return post.id.replace(/\.(md|mdx)$/, '');
}

export function postPath(post: Post): string {
  return `/articles/${postSlug(post)}`;
}

export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getFeaturedPosts(posts?: Post[]): Promise<Post[]> {
  const list = posts ?? (await getPublishedPosts());
  return list.filter((post) => post.data.featured);
}

export function postsBySport(posts: Post[], sport: SportId): Post[] {
  return posts.filter((post) => post.data.sport === sport);
}

export function postsByTag(posts: Post[], tag: string): Post[] {
  return posts.filter((post) => post.data.tags.includes(tag));
}

export function postsByAuthor(posts: Post[], authorSlug: string): Post[] {
  return posts.filter((post) => post.data.author === authorSlug);
}

export function allTags(posts: Post[]): string[] {
  return [...new Set(posts.flatMap((post) => post.data.tags))].sort();
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Chicago',
  }).format(date);
}

export function postAuthorName(post: Post): string {
  return getAuthor(post.data.author)?.name ?? post.data.author;
}

export function postSport(post: Post) {
  return sportById(post.data.sport);
}
