export const site = {
  name: '4th and 10',
  shortName: '4th & 10',
  url: 'https://4thand10.com',
  description:
    'Fourth and 10? We’re going for it. Real fans, real takes, from coast to coast.',
  // Footer eyebrow. Homepage hero uses heroTagline + heroSubhead.
  tagline: 'Always going for it.',
  heroTaglineLead: 'Fourth and 10? We’re',
  heroTaglineAccent: 'going for it.',
  heroTaglineRest: 'Real fans, real takes, from coast to coast.',
  heroSubhead: 'Every fan base has that friend. We handed them the mic.',
  locale: 'en_US',
  /**
   * Public contact email. Leave empty until a real inbox exists —
   * the contact page will show a clearly labeled placeholder.
   */
  contactEmail: 'buttfumble@4thand10.com',
  socials: [
    {
      network: 'instagram',
      name: 'Instagram',
      handle: '@fourthandtenpodcast',
      href: 'https://www.instagram.com/fourthandtenpodcast/',
    },
    {
      network: 'youtube',
      name: 'YouTube',
      handle: '@FourthandTenPodcast',
      href: 'https://www.youtube.com/@FourthandTenPodcast',
    },
  ],
} as const;

export type SocialLink = (typeof site.socials)[number];

export const sports = {
  cfb: {
    id: 'cfb',
    label: 'College Football',
    shortLabel: 'CFB',
    href: '/college-football',
    description: 'College football coverage from 4th and 10.',
  },
  nfl: {
    id: 'nfl',
    label: 'NFL',
    shortLabel: 'NFL',
    href: '/nfl',
    description: 'NFL coverage from 4th and 10.',
  },
  nba: {
    id: 'nba',
    label: 'NBA',
    shortLabel: 'NBA',
    href: '/nba',
    description: 'NBA coverage from 4th and 10.',
  },
  mlb: {
    id: 'mlb',
    label: 'MLB',
    shortLabel: 'MLB',
    href: '/mlb',
    description: 'Baseball coverage from 4th and 10.',
  },
  reality: {
    id: 'reality',
    label: 'Reality TV',
    shortLabel: 'Reality TV',
    href: '/reality-tv',
    description: 'Competitive reality television from 4th and 10.',
  },
} as const;

export type SportId = keyof typeof sports;

export const featuredTagsBySport: Record<
  SportId,
  ReadonlyArray<{ slug: string; label: string }>
> = {
  cfb: [{ slug: 'oregon-ducks', label: 'Oregon Ducks' }],
  nfl: [],
  nba: [{ slug: 'trail-blazers', label: 'Trail Blazers' }],
  mlb: [],
  reality: [],
};

export const authors = {
  'mehdi-sianaki': {
    slug: 'mehdi-sianaki',
    name: 'Mehdi Sianaki',
    role: 'Co-owner of 4th and 10',
    bio: [
      'Pacific Northwest native, lifelong sports enthusiast, and passionate Oregon Ducks fan. I’ve always been fascinated by the strategy, psychology, and unpredictability of college football. Beyond the scoreboard, I love breaking down coaching decisions, team dynamics, recruiting, and the narratives that shape the game.',
      'As the host of 4th and 10, I bring an analytical perspective, bold takes, humor, and a genuine passion for college football. I’m here to challenge conventional narratives, spark meaningful debates, and connect with fans who love the game as much as I do.',
      'Because football is more than a game. It’s strategy, culture, and a way of life.',
    ],
    bioExcerpt: 'Pacific Northwest native, lifelong sports enthusiast, and passionate Oregon Ducks fan.',
    instagram: 'https://www.instagram.com/mehdisianaki444/',
    instagramHandle: '@mehdisianaki444',
    // Full-frame portrait, uncropped. Source aspect is 1035×1600 (≈ 662×1024).
    photo: {
      alt: 'Mehdi Sianaki',
      width: 662,
      height: 1023,
      dir: '/images/authors/mehdi-sianaki',
      widths: [400, 662, 800],
    },
  },
  'tristan-olson': {
    slug: 'tristan-olson',
    name: 'Tristan Olson',
    role: 'Co-owner of 4th and 10',
    bio: [
      'Growing up, I loved the Pac-10. I spent so many nights watching Pac-10 games, and I always wanted to go to a Pac-10 school. I did, at the University of Oregon. I remember watching the struggling Cal teams coached by Tom Holmoe, which were a far cry from the Jeff Tedford years that followed, and I still follow the Cal Bears today. Some of my favorite nights were spent with my childhood friends watching late night Hawaii games at 9 PM.',
      'My favorite Ducks memory is Oregon\'s run to the 2017 Final Four, when I went to the game in Arizona. Being at the 2020 Rose Bowl for Oregon versus Wisconsin was another great one. I\'ve been to more sporting events than I can ever account for, and I just love going to any game I can get to, with my friends or even by myself. I also follow all my friends\' sports teams.',
      'My love for college football has always stayed strong, and 4th and 10 is my passion project. I built it to bring fans real scoops, real fun, and good vibes. This one\'s for the Gipper.',
    ],
    bioExcerpt: 'Growing up, I loved the Pac-10.',
    // Landscape photo from the 2020 Rose Bowl, Oregon vs Wisconsin.
    photo: {
      alt: 'Tristan Olson at the 2020 Rose Bowl, Oregon vs Wisconsin',
      width: 1258,
      height: 945,
      dir: '/images/authors/tristan-olson',
      widths: [400, 662, 800, 1258],
    },
  },
  mike: {
    slug: 'mike',
    name: 'Mike',
    role: 'Contributor',
    bio: ['Contributor at 4th and 10.'],
    bioExcerpt: 'Contributor at 4th and 10.',
  },
  'the-crew': {
    slug: 'the-crew',
    name: 'The 4th and 10 Crew',
    role: '4th and 10',
    bio: ['Real fans, real takes, from coast to coast.'],
    bioExcerpt: 'Real fans, real takes, from coast to coast.',
  },
} as const;

export type AuthorSlug = keyof typeof authors;
export type Author = (typeof authors)[AuthorSlug];

export const defaultAuthor = authors['mehdi-sianaki'];

export const primaryNav = [
  { href: '/', label: 'Home' },
  { href: '/podcast', label: 'Podcast' },
  { href: '/college-football', label: 'CFB', longLabel: 'College Football' },
  { href: '/nfl', label: 'NFL', longLabel: 'NFL' },
  { href: '/nba', label: 'NBA', longLabel: 'NBA' },
  { href: '/mlb', label: 'MLB', longLabel: 'MLB' },
  { href: '/reality-tv', label: 'Reality TV', longLabel: 'Reality TV' },
  { href: '/merch', label: 'Merch' },
] as const;

// Footer "Sections" list. Kept separate so the header nav can change without
// changing the footer.
export const footerNav = [
  { href: '/articles', label: 'Articles' },
  { href: '/college-football', label: 'CFB', longLabel: 'College Football' },
  { href: '/nfl', label: 'NFL', longLabel: 'NFL' },
  { href: '/nba', label: 'NBA', longLabel: 'NBA' },
  { href: '/mlb', label: 'MLB', longLabel: 'MLB' },
  { href: '/reality-tv', label: 'Reality TV', longLabel: 'Reality TV' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
] as const;

export function getAuthor(slug: string): Author | undefined {
  return authors[slug as AuthorSlug];
}

export function sportById(id: string | undefined) {
  if (!id) return undefined;
  if (id in sports) return sports[id as SportId];
  return undefined;
}

// Tag words that are acronyms and should stay in all caps, e.g. "nfl" shows as "NFL".
const acronymTags = new Set(['nfl', 'nba', 'mlb', 'cfb', 'cfp']);

export function tagLabel(slug: string): string {
  for (const list of Object.values(featuredTagsBySport)) {
    const match = list.find((tag) => tag.slug === slug);
    if (match) return match.label;
  }
  return slug
    .split('-')
    .map((part) =>
      acronymTags.has(part.toLowerCase())
        ? part.toUpperCase()
        : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(' ');
}

export function absoluteUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (normalized === '/') return site.url;
  return `${site.url}${normalized}`;
}

export function ogImageUrl(slug: string): string {
  return absoluteUrl(`/og/${slug}.png`);
}
