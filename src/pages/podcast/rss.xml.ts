import type { APIContext } from 'astro';
import { absoluteUrl, site } from '../../data/site';
import {
  audioType,
  audioUrl,
  clockDuration,
  episodePath,
  getPublishedEpisodes,
  podcast,
} from '../../lib/episodes';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(_context: APIContext) {
  const episodes = await getPublishedEpisodes();
  const cover = absoluteUrl(podcast.cover);
  const feedUrl = absoluteUrl(podcast.feedPath);
  const lastBuild = episodes[0]?.data.date ?? new Date();

  const items = episodes
    .map((episode) => {
      const link = absoluteUrl(episodePath(episode));
      const title = `Episode ${episode.data.number}: ${episode.data.title}`;
      return `    <item>
      <title>${esc(title)}</title>
      <itunes:title>${esc(episode.data.title)}</itunes:title>
      <link>${link}</link>
      <guid isPermaLink="false">4thand10-podcast-episode-${episode.data.number}</guid>
      <pubDate>${episode.data.date.toUTCString()}</pubDate>
      <description>${esc(episode.data.description)}</description>
      <itunes:summary>${esc(episode.data.description)}</itunes:summary>
      <enclosure url="${esc(audioUrl(episode))}" length="${episode.data.audioBytes}" type="${audioType(episode.data.audio)}" />
      <itunes:duration>${clockDuration(episode.data.duration)}</itunes:duration>
      <itunes:episode>${episode.data.number}</itunes:episode>
      <itunes:episodeType>full</itunes:episodeType>
      <itunes:explicit>${episode.data.explicit ? 'true' : 'false'}</itunes:explicit>
      <itunes:author>${esc(episode.data.hosts.join(' and '))}</itunes:author>
      <itunes:image href="${cover}" />
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${esc(podcast.title)}</title>
    <link>${absoluteUrl(podcast.path)}</link>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
    <language>en-us</language>
    <copyright>© ${lastBuild.getFullYear()} ${esc(site.name)}</copyright>
    <description>${esc(podcast.description)}</description>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <image>
      <url>${cover}</url>
      <title>${esc(podcast.title)}</title>
      <link>${absoluteUrl(podcast.path)}</link>
    </image>
    <itunes:title>${esc(podcast.title)}</itunes:title>
    <itunes:author>${esc(podcast.author)}</itunes:author>
    <itunes:summary>${esc(podcast.description)}</itunes:summary>
    <itunes:type>episodic</itunes:type>
    <itunes:owner>
      <itunes:name>${esc(podcast.ownerName)}</itunes:name>
      <itunes:email>${esc(site.contactEmail)}</itunes:email>
    </itunes:owner>
    <itunes:image href="${cover}" />
    <itunes:category text="${podcast.category}" />
    <itunes:explicit>${podcast.explicit ? 'true' : 'false'}</itunes:explicit>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
