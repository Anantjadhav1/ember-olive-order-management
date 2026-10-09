/**
 * Responsive image helpers for the locally hosted, Unsplash-licensed media library
 * (see scripts/media/media-sources.json for sources).
 */
export interface ResponsiveImage {
  src: string;
  srcSet?: string;
  sizes?: string;
}

const DISH_PATTERN = /^\/media\/dishes\/(.+)-(?:600|1100)\.webp$/;

/** Dish images are stored as -600 and -1100 WebP variants (4:3). */
export function dishImage(url: string | null | undefined, sizes?: string): ResponsiveImage | null {
  if (!url) return null;
  const match = DISH_PATTERN.exec(url);
  if (!match) return { src: url };
  const base = `/media/dishes/${match[1]}`;
  return {
    src: `${base}-1100.webp`,
    srcSet: `${base}-600.webp 600w, ${base}-1100.webp 1100w`,
    sizes: sizes ?? '(min-width: 1280px) 28vw, (min-width: 768px) 45vw, 92vw',
  };
}

export type EditorialImageName =
  | 'wood-oven'
  | 'sliced-steak'
  | 'pizza-board'
  | 'grill-smoke'
  | 'ingredients'
  | 'bread'
  | 'olive-oil'
  | 'tomatoes'
  | 'plated-table'
  | 'bar-room'
  | 'chef-plating'
  | 'spread'
  | 'friends-dining'
  | 'dining-room';

/** Editorial images are stored as -900 and -1600 WebP variants with their original aspect. */
export function editorialImage(name: EditorialImageName, sizes = '100vw'): ResponsiveImage {
  const base = `/media/editorial/${name}`;
  return {
    src: `${base}-1600.webp`,
    srcSet: `${base}-900.webp 900w, ${base}-1600.webp 1600w`,
    sizes,
  };
}
