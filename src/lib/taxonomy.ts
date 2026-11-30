import { featuredTagsBySport, type SportId } from '../data/site';
import { allTags, type Post } from './posts';

/** Tags that should have pages even before any posts exist. */
export function reservedTags(): string[] {
  return Object.values(featuredTagsBySport).flatMap((list) =>
    list.map((tag) => tag.slug),
  );
}

export function tagsForStaticPaths(posts: Post[]): string[] {
  return [...new Set([...allTags(posts), ...reservedTags()])].sort();
}

export function isFeaturedTag(sport: SportId, slug: string): boolean {
  return featuredTagsBySport[sport].some((tag) => tag.slug === slug);
}
