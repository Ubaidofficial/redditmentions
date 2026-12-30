// Which pages search engines may index. Used by the pages (robots meta tag) and by astro.config.mjs (sitemap),
// so the two can never disagree: a page is in the sitemap exactly when it renders "index". Thin pages are still
// built and linked; they carry "noindex, follow" and stay out of the sitemap. test/sitemap-robots.test.mjs checks
// the built site against this rule.

/**
 * The day the indexing rules in this file (thresholds, INDEXED_COMPARISONS, isIndexablePath) last changed which pages
 * are listed in the sitemap. The sitemap index's <lastmod> is the later of this and the newest page date in the
 * sitemap, because a rule change alters the sitemap without changing any page's content (and so any page date).
 * Update it whenever a change here adds pages to the sitemap or removes them.
 */
// 2026-12-30: MIN_REDDITORS_TO_INDEX raised from 40 to 100, so 73 product pages (and comparisons that use them) drop out.
// Before: 2026-12-11, quotes repeated across products and comparison quotes that do not name both products removed
// (src/lib/clean.mjs); 2026-12-02, issue #24.
export const SITEMAP_RULES_CHANGED = '2026-12-30';

/**
 * Fewest Redditors for a product page to be indexed. Raised from 40 to 100 on 2026-12-30: after the December 2026 core
 * and spam updates the site's impressions fell to near zero (14 Dec) while its pages stayed indexed, so the site now
 * offers Google only the product pages with the most evidence behind them (137 of 210). The others stay built, linked
 * and "noindex, follow".
 */
export const MIN_REDDITORS_TO_INDEX = 100;
/** Fewest usable quotes for a product page to be indexed. */
export const MIN_QUOTES_TO_INDEX = 3;

/** A product page with too little evidence to be worth a search result on its own. */
export function isThinProduct(p) {
  return (p.opinions ?? 0) < MIN_REDDITORS_TO_INDEX || (p.quotes?.length ?? 0) < MIN_QUOTES_TO_INDEX;
}

/**
 * Fewest quotes of Redditors comparing the two products ("What Redditors said comparing them") for a comparison page
 * to be indexed. Without them the page mostly repeats the two product pages. Basis (Search Console URL inspection,
 * 2026-11-28): every indexed comparison had 3 or more; three of the four "Crawled - currently not indexed" had 0-1.
 */
export const MIN_COMPARISON_QUOTES_TO_INDEX = 3;

/** Whether a comparison page may be indexed and listed in the sitemap. `cat` is a category's generated data. */
export function isIndexedComparison(cat, cmp) {
  if (!INDEXED_COMPARISONS.has(`/${cat.slug}/compare/${cmp.slug}/`)) return false;
  if ((cmp.quotes?.length ?? 0) < MIN_COMPARISON_QUOTES_TO_INDEX) return false;
  const product = (slug) => cat.products.find((p) => p.slug === slug);
  const a = product(cmp.a);
  const b = product(cmp.b);
  return !!a && !!b && !isThinProduct(a) && !isThinProduct(b);
}

// Comparison pages ("X vs Y") are released in batches like the rest of the site: only the pairs listed here can be
// indexed and go in the sitemap, and then only while they pass isIndexedComparison (enough comparing quotes, no thin
// product). Every other comparison page is built with "noindex, follow".
// Paths look like '/robot-vacuums/compare/dreame-l40-vs-roborock-s8/'.
export const INDEXED_COMPARISONS = new Set([
  // Batch 1 (2026-11-25): pairs with at least one indexed product, real head-to-head evidence and under 70% shared
  // Redditors (see MAX_SHARED_SHARE in scripts/build_site_data.py).
  '/fitness-trackers/compare/garmin-forerunner-255-vs-garmin-forerunner-955/', // 243 Redditors discussed both
  '/fitness-trackers/compare/garmin-instinct-2-vs-garmin-instinct-3/', // 228
  '/wireless-earbuds/compare/anker-soundcore-liberty-4-nc-vs-anker-soundcore-liberty-4-pro/', // 122
  '/baby-strollers/compare/bugaboo-butterfly-series-vs-joolz-aer/', // 63
  '/robot-vacuums/compare/dreame-l40-vs-mova-p10-pro-ultra/', // 34
  // Batch 2 (2026-11-25): every other comparison with measurable search demand (OpenSEO keyword metrics, US,
  // monthly searches for the short form people type) and two indexable products.
  // Held back by MIN_COMPARISON_QUOTES_TO_INDEX as of 2026-11-29 (0-1 comparing quotes): 255 vs 965, 245 vs 955,
  // 245 vs 965 and Odyssey G9 G95C vs Neo G9 G95NC. They come back on their own if the data gains quotes.
  '/fitness-trackers/compare/garmin-forerunner-955-vs-garmin-forerunner-965/', // "forerunner 955 vs 965" ~250
  '/fitness-trackers/compare/garmin-forerunner-255-vs-garmin-forerunner-965/', // ~20
  '/fitness-trackers/compare/garmin-forerunner-245-vs-garmin-forerunner-955/', // ~20
  '/fitness-trackers/compare/garmin-forerunner-245-vs-garmin-forerunner-965/', // ~20
  '/ultrawide-monitors/compare/samsung-odyssey-neo-g9-g95nc-vs-samsung-odyssey-oled-g9/', // "neo g9 vs oled g9" ~30
  '/ultrawide-monitors/compare/samsung-odyssey-g9-g95c-vs-samsung-odyssey-neo-g9-g95nc/', // "odyssey g9 vs neo g9" ~30
  '/ultrawide-monitors/compare/samsung-odyssey-g9-g95c-vs-samsung-odyssey-oled-g9/', // ~20
  '/robot-vacuums/compare/roborock-qrevo-pro-vs-roborock-qx-revo/', // ~20
  '/robot-vacuums/compare/roborock-qrevo-maxv-vs-roborock-qrevo-s/', // ~20
  '/robot-vacuums/compare/roborock-qrevo-curv-series-vs-roborock-qrevo-s/', // ~20
  '/robot-vacuums/compare/roborock-qrevo-curv-series-vs-roborock-qrevo-maxv/', // ~10
  '/robot-vacuums/compare/roborock-qrevo-s-vs-roborock-qx-revo/', // ~10
  '/vacuum-cleaners/compare/miele-classic-c1-vs-miele-cx1/', // ~20
  '/wireless-earbuds/compare/anker-soundcore-aerofit-2-vs-anker-soundcore-v20i/', // ~40
  '/wireless-earbuds/compare/anker-soundcore-liberty-4-pro-vs-anker-soundcore-space-a40/', // ~30
  '/wireless-earbuds/compare/anker-soundcore-liberty-3-pro-vs-anker-soundcore-liberty-4-pro/', // ~20
  '/baby-strollers/compare/bob-gear-revolution-vs-thule-urban-glide/', // ~10
  '/baby-strollers/compare/bugaboo-butterfly-series-vs-bugaboo-fox-5-renew/', // ~10
]);

/**
 * Whether the page at `path` (e.g. '/robot-vacuums/roborock-s8/') may be indexed, which is also whether it goes in
 * the sitemap. `getCategory(slug)` returns a category's generated data, or undefined if `slug` is not a category.
 * Product and comparison pages follow isThinProduct and isIndexedComparison, the same tests their templates use for
 * the robots tag; every other page (home, category rankings, about, contact, methodology) is indexable.
 */
export function isIndexablePath(path, getCategory) {
  const parts = path.split('/').filter(Boolean);
  const cat = parts.length >= 2 ? getCategory(parts[0]) : undefined;
  if (!cat) return true;
  if (parts.length === 3 && parts[1] === 'compare') {
    const cmp = (cat.comparisons ?? []).find((c) => c.slug === parts[2]);
    return !!cmp && isIndexedComparison(cat, cmp);
  }
  if (parts.length === 2) {
    const p = cat.products.find((x) => x.slug === parts[1]);
    return !!p && !isThinProduct(p);
  }
  return true;
}
