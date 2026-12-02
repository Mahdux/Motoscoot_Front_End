// Google « Favoris » (formerly Preferred Sources). A visitor who adds the site
// sees it more often in Top Stories, AI Overviews and AI Mode, with a
// « Favorite » badge. Google offers a script or a plain deeplink; the deeplink
// adds no JavaScript to the page (PageSpeed). Only a domain is accepted, never
// a path. 2026-12-02, owner tested: « www.moto-scoot.tn » gives « Aucun
// résultat », « moto-scoot.tn » finds the site, so the bare domain it is.
// https://developers.google.com/search/docs/appearance/favorites
export const GOOGLE_FAVORITES_URL =
  'https://www.google.com/preferences/favorites?q=moto-scoot.tn';

export const GOOGLE_FAVORITES_LABEL = 'Ajouter aux favoris Google';
