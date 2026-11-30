# 4th and 10

Sports and reality-TV desk site for [4thand10.com](https://4thand10.com): college football, the NFL, the NBA, and reality TV.

Built with Astro and MDX. Designed to deploy on Vercel.

## Local development

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

## Writing a post

Add an `.mdx` file in `src/content/posts/`. Frontmatter:

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | |
| `date` | yes | |
| `description` | yes | Used for SEO and cards |
| `author` | yes | Author slug from `src/data/site.ts` (currently `mehdi-sianaki`) |
| `sport` | no | `cfb`, `nfl`, `nba`, or `reality` |
| `tags` | no | e.g. `oregon-ducks`, `trail-blazers`, `dynasty` |
| `draft` | no | Defaults to `false`. Drafts are not published |
| `heroImage` | no | Public path, e.g. `/images/example.jpg` |
| `featured` | no | If `true`, may appear in the home featured slot |

Site name, official social links, authors, and featured tags are configured in `src/data/site.ts`. Author portraits are full-frame and uncropped (`object-fit: contain`); files live in `public/images/authors/`. Official Instagram and YouTube belong in `site.socials` (header and footer). Personal social links belong only on author profiles.

## What's still a placeholder

- The welcome post is a sample intro, clearly labeled, and should be edited or replaced before launch.
- Category pages, and the Oregon Ducks / Trail Blazers / Dynasty Fantasy tag pages, are empty until real stories are written. No invented recaps or stats.
- The About page is draft copy.
- The contact page has no email until `site.contactEmail` is set. Official Instagram and YouTube are the current contact path.
- Custom domain attachment is a separate go-live step and is not done in this repo.

## License

Site source is private. Oswald and Geist fonts are licensed under the SIL Open Font License.
