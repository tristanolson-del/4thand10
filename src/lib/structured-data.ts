import { absoluteUrl, getAuthor, ogImageUrl, site, tagLabel } from '../data/site';
import { audioMimeFromSrc } from './submission';
import { postAuthorSlugs, postPath, postSlug, postSport, type Post } from './posts';
import { episodePath, podcast, type Episode } from './episodes';

type JsonLdObject = Record<string, unknown>;

export const ORGANIZATION_ID = `${site.url}/#organization`;

const LOGO_PATH = '/podcast/4th-and-10-logo-800.jpg';

function toAbsolute(pathOrUrl: string): string {
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : absoluteUrl(pathOrUrl);
}

/** ISO 8601 duration, e.g. 1497 -> "PT24M57S". */
export function isoDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return 'PT' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (s || (!h && !m) ? s + 'S' : '');
}

export function organizationLd(): JsonLdObject {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: site.name,
    url: site.url,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl(LOGO_PATH),
      width: 800,
      height: 800,
    },
    sameAs: site.socials.map((social) => social.href),
  };
}

export function webSiteLd(): JsonLdObject {
  return {
    '@type': 'WebSite',
    '@id': `${site.url}/#website`,
    name: site.name,
    url: site.url,
    description: site.description,
    publisher: { '@id': ORGANIZATION_ID },
    inLanguage: 'en-US',
  };
}

/** Organization plus WebSite, for the home page. No SearchAction because the site has no search. */
export function homeJsonLd(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationLd(), webSiteLd()],
  };
}

function authorLd(post: Post): JsonLdObject[] {
  return postAuthorSlugs(post).map((slug) => {
    const author = getAuthor(slug);
    const person: JsonLdObject = { '@type': 'Person', name: author?.name ?? slug };
    if (author) person.url = absoluteUrl(`/authors/${author.slug}`);
    return person;
  });
}

export function breadcrumbLd(items: { name: string; path?: string }[]): JsonLdObject {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => {
      const entry: JsonLdObject = { '@type': 'ListItem', position: index + 1, name: item.name };
      if (item.path) entry.item = absoluteUrl(item.path);
      return entry;
    }),
  };
}

/**
 * BlogPosting, BreadcrumbList and the publisher Organization for one article.
 * Adds an AudioObject when the article has a clip.
 */
export function articleJsonLd(post: Post): JsonLdObject {
  const slug = postSlug(post);
  const url = absoluteUrl(postPath(post));
  const sport = postSport(post);

  const image = post.data.heroImage
    ? { '@type': 'ImageObject', url: toAbsolute(post.data.heroImage) }
    : { '@type': 'ImageObject', url: ogImageUrl(slug), width: 1200, height: 630 };

  const article: JsonLdObject = {
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: post.data.title,
    description: post.data.seoDescription ?? post.data.description,
    datePublished: post.data.date.toISOString(),
    dateModified: (post.data.updated ?? post.data.date).toISOString(),
    author: authorLd(post),
    image,
    publisher: { '@id': ORGANIZATION_ID },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    inLanguage: 'en-US',
  };
  if (sport) article.articleSection = sport.label;
  if (post.data.tags.length > 0) article.keywords = post.data.tags.map((tag) => tagLabel(tag));

  const graph: JsonLdObject[] = [article];

  if (post.data.audio) {
    const audioId = `${url}#audio`;
    const audio: JsonLdObject = {
      '@type': 'AudioObject',
      '@id': audioId,
      name: post.data.audioTitle ?? `Audio: ${post.data.title}`,
      contentUrl: toAbsolute(post.data.audio),
    };
    const mime = audioMimeFromSrc(post.data.audio);
    if (mime) audio.encodingFormat = mime;
    graph.push(audio);
    article.audio = { '@id': audioId };
  }

  const crumbs: { name: string; path?: string }[] = [{ name: 'Home', path: '/' }];
  if (sport) crumbs.push({ name: sport.label, path: sport.href });
  else crumbs.push({ name: 'Articles', path: '/articles' });
  crumbs.push({ name: post.data.title });
  graph.push(breadcrumbLd(crumbs));
  graph.push(organizationLd());

  return { '@context': 'https://schema.org', '@graph': graph };
}

const SERIES_ID = `${site.url}${podcast.path}#series`;

export function podcastSeriesLd(): JsonLdObject {
  return {
    '@type': 'PodcastSeries',
    '@id': SERIES_ID,
    name: podcast.title,
    url: absoluteUrl(podcast.path),
    description: podcast.description,
    image: absoluteUrl(podcast.coverSmall),
    author: [
      { '@type': 'Person', name: 'Tristan Olson', url: absoluteUrl('/authors/tristan-olson') },
      { '@type': 'Person', name: 'Mehdi Sianaki', url: absoluteUrl('/authors/mehdi-sianaki') },
    ],
    webFeed: absoluteUrl(podcast.feedPath),
    publisher: { '@id': ORGANIZATION_ID },
    inLanguage: 'en-US',
  };
}

export function podcastEpisodeLd(episode: Episode): JsonLdObject {
  const url = absoluteUrl(episodePath(episode));
  return {
    '@type': 'PodcastEpisode',
    '@id': `${url}#episode`,
    name: episode.data.title,
    episodeNumber: episode.data.number,
    datePublished: episode.data.date.toISOString(),
    description: episode.data.seoDescription ?? episode.data.description,
    url,
    timeRequired: isoDuration(episode.data.duration),
    image: absoluteUrl(podcast.coverSmall),
    associatedMedia: {
      '@type': 'AudioObject',
      contentUrl: toAbsolute(episode.data.audio),
      encodingFormat: 'audio/mpeg',
      contentSize: String(episode.data.audioBytes),
      duration: isoDuration(episode.data.duration),
    },
    partOfSeries: { '@type': 'PodcastSeries', '@id': SERIES_ID, name: podcast.title, url: absoluteUrl(podcast.path) },
  };
}

/** PodcastSeries plus one PodcastEpisode per published episode and a BreadcrumbList, for /podcast. */
export function podcastPageJsonLd(episodes: Episode[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      podcastSeriesLd(),
      ...episodes.map((episode) => podcastEpisodeLd(episode)),
      breadcrumbLd([{ name: 'Home', path: '/' }, { name: podcast.title }]),
      organizationLd(),
    ],
  };
}

/** BreadcrumbList for an episode page, added next to the existing PodcastEpisode markup. */
export function episodeBreadcrumbJsonLd(episode: Episode): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd([
        { name: 'Home', path: '/' },
        { name: podcast.title, path: podcast.path },
        { name: `Episode ${episode.data.number}: ${episode.data.title}` },
      ]),
    ],
  };
}
