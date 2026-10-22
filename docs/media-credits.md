# Media credits and provenance

All photography in `apps/web/public/media` comes from [Unsplash](https://unsplash.com) and is
used under the [Unsplash License](https://unsplash.com/license): free to use, including for
commercial purposes, without permission. Attribution is not required but is recorded here as
good practice.

- **Source list:** [`scripts/media/media-sources.json`](../scripts/media/media-sources.json)
  maps every local file name to its Unsplash photo id (`https://images.unsplash.com/photo-<id>`).
- **Reproduction:** `node scripts/media/fetch-media.mjs` re-downloads the library as responsive
  WebP variants (`-600`/`-1100` for dishes at 4:3, `-900`/`-1600` for editorial images).
- **Selection:** candidates were reviewed on contact sheets. Photos with visible brand logos or
  that centre identifiable people were not used for prominent placements.

## Signature dessert (3D)

The home page's "Built layer by layer" section is a real-time three.js scene: the Ember Black
Forest is built from procedural geometry and textures painted on canvases at start-up, so it
uses no 3D models, photographs or downloads. Its menu photo
(`dishes/ember-black-forest-cake-*.webp`) is a still rendered from that same scene by
[`scripts/media/render-signature-dessert.mjs`](../scripts/media/render-signature-dessert.mjs);
its alt text says it is a 3D render. It is original work, not from Unsplash. To use a real
photograph instead, replace both files (4:3, 1100 and 600 px wide) and edit `imageAlt` for the
dish in `database/seeds/menu.json`.

## Hero video and Higgsfield

The brief asked for an optional AI-generated hero video (Higgsfield). The Higgsfield account
connected during the build had **0 credits on a free plan**, so no generation requests were
made: nothing was spent and no paid action was taken.

The hero therefore uses a CSS-animated sequence of three photographs (slow Ken Burns zoom and
crossfade), which:

- needs no video download, so it is light on mobile data;
- is disabled automatically for `prefers-reduced-motion` (the first photo is shown still);
- renders immediately with SSR, with no layout shift.

To add a real video later (for example one generated with Higgsfield), put `hero.mp4` and/or
`hero.webm` in `apps/web/public/media/hero/` and set `HERO_VIDEO` in
`apps/web/app/features/landing/hero.tsx`. The component only plays it muted, inline and
looping, after hydration, and never for reduced-motion or Save-Data visitors. It falls back to
the photographs if the file fails to load.

## Fonts

- [Fraunces](https://fonts.google.com/specimen/Fraunces) (SIL Open Font License) and
  [Manrope](https://fonts.google.com/specimen/Manrope) (SIL Open Font License), self-hosted
  through the `@fontsource-variable` npm packages.
- Icons: [Lucide](https://lucide.dev) (ISC License).
