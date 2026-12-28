/**
 * Address of the unlisted test page of the new home hero. It is a variant of
 * the home address, not a new page: same HTML, canonical « / », no rewrite to
 * add in vercel.json, nothing in the sitemap. Opened from the « © » of the
 * footer (components/Footer.tsx) or by typing the address.
 */
export type HeroPhoto = 'pilote' | 'casque';

export const homePreviewUrl = (photo?: unknown): string =>
  photo === 'casque' ? '/?apercu=hero&photo=casque' : '/?apercu=hero';

/** Does this home address ask for the test page? */
export const isHomePreview = (view: string, query: Record<string, unknown>): boolean =>
  view === 'home' && query.apercu === 'hero';
