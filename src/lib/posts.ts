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

export function postAuthorSlugs(post: Post): string[] {
  const value = post.data.author;
  return Array.isArray(value) ? value : [value];
}

export function postAuthorEntries(post: Post): { slug: string; name: string; linked: boolean }[] {
  return postAuthorSlugs(post).map((slug) => {
    const author = getAuthor(slug);
    return { slug, name: author?.name ?? slug, linked: Boolean(author) };
  });
}

export function postsByAuthor(posts: Post[], authorSlug: string): Post[] {
  return posts.filter((post) => postAuthorSlugs(post).includes(authorSlug));
}

export function allTags(posts: Post[]): string[] {
  return [...new Set(posts.flatMap((post) => post.data.tags))].sort();
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function postAuthorName(post: Post): string {
  const names = postAuthorEntries(post).map((author) => author.name);
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function postSport(post: Post) {
  return sportById(post.data.sport);
}

/**
 * Related articles for the "Related articles" block.
 * Score: 3 points per shared tag, 1 point for the same sport. Skips the article itself.
 * Ties go to the newer article. Returns nothing when no other article scores, so unrelated picks are never shown.
 */
export function getRelatedPosts(post: Post, posts: Post[], limit = 3): Post[] {
  const tags = new Set(post.data.tags);
  return posts
    .filter((other) => other.id !== post.id)
    .map((other) => {
      const shared = other.data.tags.filter((tag) => tags.has(tag)).length;
      const sameSport = Boolean(post.data.sport) && other.data.sport === post.data.sport;
      return { other, score: shared * 3 + (sameSport ? 1 : 0) };
    })
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score || b.other.data.date.getTime() - a.other.data.date.getTime(),
    )
    .slice(0, limit)
    .map((entry) => entry.other);
}
