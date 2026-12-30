import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { loadEnv } from 'vite';
import { isIndexablePath, SITEMAP_RULES_CHANGED } from './src/lib/indexing.mjs';
import { lastModified } from './src/lib/page-dates.mjs';
import { cleanCategory } from './src/lib/clean.mjs';
import { applyEditorial, editorialPageDates, mergePageDates } from './src/lib/editorial.mjs';
import { readEditorialFiles } from './src/lib/editorial-files.mjs';

const SITE_URL = 'https://askthesubs.com';

// The sitemap lists exactly the pages that render <meta name="robots" content="index,...">: isIndexablePath is the
// one rule for both (thin products and unreleased comparisons are "noindex, follow" and left out). Until 2026-12 the
// sitemap also had a hand-kept allowlist for staged release, which left 163 indexable product pages out of it
// (issue #24); pages are now held back from search only through the robots rule, never by the sitemap alone.
const GEN = new URL('./src/data/generated/', import.meta.url);
const CATEGORIES = new Map();
// Hand-researched verdicts (src/data/editorial/), attached the same way src/lib/data.ts does for the pages.
const EDITORIAL = readEditorialFiles();
if (existsSync(GEN)) {
  for (const f of readdirSync(GEN)) {
    if (!f.endsWith('.json') || f === 'categories.json' || f === 'page_dates.json' || f.endsWith('.comparisons.json')) continue;
    const cat = JSON.parse(readFileSync(new URL(f, GEN), 'utf8'));
    if (cat.slug && Array.isArray(cat.products)) CATEGORIES.set(cat.slug, applyEditorial(cleanCategory(cat), EDITORIAL.get(cat.slug)));
  }
}
// Pages built with "noindex,nofollow" everywhere (PUBLIC_NOINDEX=true, or the sample fixture when there is no
// generated data; see src/layouts/Base.astro) get an empty sitemap, for the same reason.
const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'PUBLIC_');
const SITE_NOINDEX = (process.env.PUBLIC_NOINDEX ?? env.PUBLIC_NOINDEX) === 'true' || CATEGORIES.size === 0;

// The day each page's content last changed (its data, from scripts/build_site_data.py, or a template change recorded
// in src/lib/page-dates.mjs), used as the sitemap's <lastmod>. Pages with no recorded date get no <lastmod> rather than
// the build date, which search engines learn to ignore.
const DATES_FILE = new URL('page_dates.json', GEN);
// Researched pages are dated by the later of their data date and their research date (src/lib/editorial.mjs).
const PAGE_DATES = [...CATEGORIES.keys()].reduce(
  (dates, slug) => mergePageDates(dates, editorialPageDates(slug, EDITORIAL.get(slug))),
  existsSync(DATES_FILE) ? JSON.parse(readFileSync(DATES_FILE, 'utf8')) : {},
);
const withLastmod = (item) => {
  const date = lastModified(new URL(item.url).pathname, PAGE_DATES);
  return date ? { ...item, lastmod: date } : item;
};

const inSitemap = (page) => !SITE_NOINDEX && isIndexablePath(new URL(page).pathname, (slug) => CATEGORIES.get(slug));

// @astrojs/sitemap dates each sitemap in sitemap-index.xml by the newest <lastmod> inside it. That misses changes to
// which pages are listed (a rule change in indexing.mjs adds or drops pages without changing any page's date), so
// after the build, each index entry gets the later of that date and SITEMAP_RULES_CHANGED.
const sitemapIndexLastmod = {
  name: 'sitemap-index-lastmod',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const file = new URL('sitemap-index.xml', dir);
      if (!existsSync(file)) return;
      const rules = new Date(SITEMAP_RULES_CHANGED + 'T00:00:00.000Z');
      const xml = readFileSync(file, 'utf8').replace(/<sitemap>([\s\S]*?)<\/sitemap>/g, (entry, body) => {
        const current = body.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
        if (current && new Date(current) >= rules) return entry;
        const loc = body.match(/<loc>[^<]+<\/loc>/)[0];
        return `<sitemap>${loc}<lastmod>${rules.toISOString()}</lastmod></sitemap>`;
      });
      writeFileSync(file, xml);
    },
  },
};

// Fully static site: no adapter needed. Cloudflare Workers serves ./dist (see wrangler.jsonc).
export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: inSitemap, serialize: withLastmod }), sitemapIndexLastmod],
});
