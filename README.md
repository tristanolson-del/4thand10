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
| `tags` | no | e.g. `oregon-ducks`, `trail-blazers` |
| `draft` | no | Defaults to `false`. Drafts are not published |
| `heroImage` | no | Public path, e.g. `/images/example.jpg` |
| `heroFocus` | no | Focus used for the 16:9 thumbnail crop. Defaults to `attention`. See [thumbnails](docs/thumbnails.md) |
| `featured` | no | If `true`, may appear in the home featured slot |

Every new article image goes through `node scripts/optimize-thumbnail.mjs <input image> <post-slug>`, which saves the full image to `assets/thumbnail-originals/` and creates a 16:9 smart crop. Use `node scripts/recrop-thumbnail.mjs <post-slug> --focus top` to choose another focus. See [docs/thumbnails.md](docs/thumbnails.md). Thumbnail cropping requires no approval from Tristan.

Site name, official social links, authors, and featured tags are configured in `src/data/site.ts`. Author portraits are full-frame and uncropped (`object-fit: contain`); files live in `public/images/authors/`. Official Instagram and YouTube belong in `site.socials` (header and footer). Personal social links belong only on author profiles.

## What's still a placeholder

- The welcome post is a sample intro, clearly labeled, and should be edited or replaced before launch.
- Category pages, and the Oregon Ducks / Trail Blazers tag pages, are empty until real stories are written. No invented recaps or stats.
- The About page is draft copy.
- The contact page has no email until `site.contactEmail` is set. Official Instagram and YouTube are the current contact path.
- Custom domain attachment is a separate go-live step and is not done in this repo.



## Crew submissions and article audio

Writers can send a piece at `/submit`. They can record a take in the browser or attach an audio file. The recorded clip uses the same private upload path as an attached file, and it shows up in the GitHub issue as the audio link.

Accepted audio: MP3, M4A, WAV, AAC, OGG, and WebM, up to 25 MB. Chrome and Firefox usually record WebM. Safari and iPhone usually record M4A or MP4. Recording in the form stops at 10 minutes so the clip stays under that size cap.

The article audio player will tag a `.webm` file as `audio/webm`. Safari often cannot play WebM. Before publishing a WebM clip, convert it to MP3 or M4A with ffmpeg, copy the file into `public/audio/`, and set the post `audio` field to that public path. Example:

```bash
ffmpeg -i input.webm -c:a aac public/audio/slug.m4a
```

## License

Site source is private. Oswald and Geist fonts are licensed under the SIL Open Font License.
