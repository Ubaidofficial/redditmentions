// The day each page last changed, as shown on the page ("Updated ..."), in its structured data and as its sitemap
// <lastmod>. Used by astro.config.mjs (sitemap) and src/lib/data.ts (modifiedOn), so the two always agree.
//
// page_dates.json (scripts/build_site_data.py) dates each page by its data only: template changes are not detected
// there. When a template change adds substantial content to every page of a kind, record it here, and those pages are
// dated by the later of their data date and this date. Leave small changes (link lists, wording) out, so <lastmod>
// keeps meaning "the content changed" and search engines keep trusting it.

/** Day a template change last substantially changed every page of this kind ("YYYY-MM-DD"). */
export const TEMPLATE_CHANGED = {
  home: '2026-12-03', // Top picks from every category (links to 18 product pages).
  product: '2026-12-03', // "How it compares" table against the products ranked nearest, and the category's top 10.
};

/** "home", "product" or "comparison" for a site path; null for a category or a standalone page (about, contact...). */
export function pageKind(path) {
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return 'home';
  if (parts.length === 3 && parts[1] === 'compare') return 'comparison';
  if (parts.length === 2) return 'product';
  return null;
}

/**
 * "YYYY-MM-DD" the page at `path` last changed, or null when page_dates.json has no date for it (the sample fixture,
 * older data builds): a page with no recorded date gets none rather than a guess.
 */
export function lastModified(path, pageDates) {
  const data = pageDates[path] ?? null;
  if (!data) return null;
  const template = TEMPLATE_CHANGED[pageKind(path)];
  return template && template > data ? template : data;
}
