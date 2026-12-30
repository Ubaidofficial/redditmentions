// Checks the built site (run `npm run build` first): the sitemap lists exactly the pages whose robots meta tag says
// "index", and each listed URL carries the <lastmod> recorded for it (page_dates.json, or a later template change in
// src/lib/page-dates.mjs). See src/lib/indexing.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITEMAP_RULES_CHANGED } from '../src/lib/indexing.mjs';
import { lastModified } from '../src/lib/page-dates.mjs';
import { editorialPageDates, mergePageDates } from '../src/lib/editorial.mjs';
import { readEditorialFiles } from '../src/lib/editorial-files.mjs';

const SITE_URL = 'https://askthesubs.com';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const DATES = fileURLToPath(new URL('../src/data/generated/page_dates.json', import.meta.url));

function htmlPages(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...htmlPages(full));
    else if (name === 'index.html') out.push(full);
  }
  return out;
}

function sitemapEntries() {
  const index = readFileSync(join(DIST, 'sitemap-index.xml'), 'utf8');
  const entries = new Map();
  for (const [, loc] of index.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const xml = readFileSync(join(DIST, new URL(loc).pathname), 'utf8');
    for (const [, body] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const url = body.match(/<loc>([^<]+)<\/loc>/)[1];
      const lastmod = body.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.slice(0, 10) ?? null; // date part
      assert.ok(!entries.has(url), `listed twice in the sitemap: ${url}`);
      entries.set(url, lastmod);
    }
  }
  return entries;
}

function robotsByUrl() {
  const robots = new Map();
  for (const file of htmlPages(DIST)) {
    const html = readFileSync(file, 'utf8');
    const tags = [...html.matchAll(/<meta name="robots" content="([^"]*)"/g)];
    const path = '/' + relative(DIST, file).split(sep).slice(0, -1).map((s) => s + '/').join('');
    assert.equal(tags.length, 1, `${path} should have exactly one robots meta tag, has ${tags.length}`);
    robots.set(SITE_URL + path, tags[0][1]);
  }
  return robots;
}

test('built site exists', () => {
  assert.ok(existsSync(join(DIST, 'sitemap-index.xml')), 'dist/sitemap-index.xml is missing: run `npm run build` first');
});

test('sitemap lists exactly the pages whose robots meta says index', () => {
  const sitemap = sitemapEntries();
  const robots = robotsByUrl();
  const indexable = [...robots].filter(([, c]) => /(^|,)\s*index\b/.test(c)).map(([u]) => u);
  const missing = indexable.filter((u) => !sitemap.has(u));
  const extra = [...sitemap.keys()].filter((u) => !indexable.includes(u));
  assert.deepEqual(missing, [], `pages rendered "index" but missing from the sitemap:\n${missing.join('\n')}`);
  assert.deepEqual(extra, [], `sitemap URLs that are not built or not rendered "index":\n${extra.join('\n')}`);
  // Everything left out must say noindex, not just be absent.
  for (const [url, content] of robots) {
    if (!sitemap.has(url)) assert.match(content, /noindex/, `${url} is not in the sitemap but is not noindex`);
  }
});

test('each sitemap URL carries the lastmod recorded for its content', () => {
  // Researched pages are dated by the later of their data date and their research date, as in astro.config.mjs.
  let dates = existsSync(DATES) ? JSON.parse(readFileSync(DATES, 'utf8')) : {};
  if (existsSync(DATES)) for (const [slug, ed] of readEditorialFiles()) dates = mergePageDates(dates, editorialPageDates(slug, ed));
  for (const [url, lastmod] of sitemapEntries()) {
    const expected = lastModified(new URL(url).pathname, dates);
    assert.equal(lastmod, expected, `${url}: <lastmod> ${lastmod}, page_dates.json and page-dates.mjs say ${expected}`);
  }
});

test('sitemap index dates each sitemap by its newest page or the last indexing-rule change, whichever is later', () => {
  const index = readFileSync(join(DIST, 'sitemap-index.xml'), 'utf8');
  const entries = [...index.matchAll(/<sitemap>([\s\S]*?)<\/sitemap>/g)];
  assert.ok(entries.length > 0, 'sitemap-index.xml lists no sitemaps');
  for (const [, body] of entries) {
    const loc = body.match(/<loc>([^<]+)<\/loc>/)[1];
    const lastmod = body.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.slice(0, 10);
    const xml = readFileSync(join(DIST, new URL(loc).pathname), 'utf8');
    const pageDates = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1].slice(0, 10));
    const expected = [...pageDates, SITEMAP_RULES_CHANGED].sort().at(-1);
    assert.equal(lastmod, expected, `${loc}: index <lastmod> ${lastmod}, expected ${expected}`);
  }
});
