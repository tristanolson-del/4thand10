# Article thumbnails

Every article thumbnail, including every image uploaded with an article submission, goes through the automatic 16:9 crop before publishing. Set the post's `heroImage` to the path the script prints. The publishing process checks the crop and can change the focus itself. No approval from Tristan is needed for thumbnails.

```bash
node scripts/optimize-thumbnail.mjs <input image> <post-slug> [--focus <value>]
node scripts/recrop-thumbnail.mjs <post-slug> [--focus <value>]
```

- The first command saves the full image, automatically rotated and capped at 2400 px on its longest side, to `assets/thumbnail-originals/<post-slug>.jpg`. This folder is outside `public/`, so the full image is kept in the repository without being published as a separate website asset.
- It writes `public/images/thumbnails/<post-slug>.jpg`, a 16:9 JPEG up to 1600x900. Smaller images are cropped at their native resolution without enlarging them. Commit both the original and the cropped thumbnail.
- The second command crops again from the saved original. Without a focus option, it keeps the post's existing `heroFocus`, or uses `attention`. For an older thumbnail with no saved original, it saves the current thumbnail first, which may already be cropped.
- `--focus` accepts `attention` (default), `entropy`, `center`, `top`, `bottom`, `left`, `right`, or `"x,y"`. The percentages mark the point to center on, from the top left of the image. For example, `--focus "50,20"` centers on a point halfway across and 20% down, stopping at the image edges.
- If the post exists, both scripts record a non-default focus in its optional `heroFocus` frontmatter field. Resetting with `--focus attention` removes that field. If the post does not exist yet and an override was used, add the printed `heroFocus` line when creating it.

The submission form only reduces very large uploads and stores the full picture privately. Cropping happens when the submission is published. Dedicated listing-only thumbnails (`listingThumbnail`) remain separate and keep their existing uncropped display.
