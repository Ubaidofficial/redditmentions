// Reads the generated data (site/src/data/generated/*.json, built from your own machine by
// scripts/build_site_data.py). If it is missing, falls back to a clearly marked fixture so the
// site still builds for development. Fixture builds are never indexable.
import { lastModified } from './page-dates.mjs';
import { cleanCategory } from './clean.mjs';
import { applyEditorial, editorialPageDates, mergePageDates } from './editorial.mjs';

const generated = import.meta.glob('../data/generated/*.json', { eager: true, import: 'default' }) as Record<string, any>;
const fixture = import.meta.glob('../data/fixture/*.json', { eager: true, import: 'default' }) as Record<string, any>;
// Hand-researched verdicts and quotes, one file per category (src/data/editorial/README.md). Only applied to real data.
const editorialFiles = import.meta.glob('../data/editorial/*.json', { eager: true, import: 'default' }) as Record<string, any>;

const hasGenerated = Object.keys(generated).some((k) => k.endsWith('/categories.json'));
const files = hasGenerated ? generated : fixture;

export const usingFixture = !hasGenerated;

function load(name: string): any {
  const key = Object.keys(files).find((k) => k.endsWith('/' + name + '.json'));
  if (!key) throw new Error(`Missing data file: ${name}.json`);
  return files[key];
}

export const meta = load('categories');
export const categories: any[] = meta.categories;
/** A category's editorial file (src/data/editorial/<slug>.json), or null. Never used with the sample fixture. */
export function editorialFor(slug: string): any {
  if (!hasGenerated) return null;
  const key = Object.keys(editorialFiles).find((k) => k.endsWith('/' + slug + '.json'));
  return key ? editorialFiles[key] : null;
}

// Each category is cleaned once (repeated and mismatched quotes removed, see clean.mjs), the same way astro.config.mjs
// cleans it for the sitemap, so pages and sitemap judge the same content. Its editorial content is then attached
// (editorial.mjs); an invalid editorial file stops the build with a list of what to fix.
const cleaned = new Map<string, any>();
export function getCategory(slug: string): any {
  if (!cleaned.has(slug)) cleaned.set(slug, applyEditorial(cleanCategory(load(slug)), editorialFor(slug)));
  return cleaned.get(slug);
}

// The day each page's content last changed ({ "/robot-vacuums/": "2026-11-25", ... }), written by
// scripts/build_site_data.py. Missing for the sample fixture and for older data builds: pages then show no date.
const datesKey = Object.keys(files).find((k) => k.endsWith('/page_dates.json'));
// Researched pages (editorial files) are dated by the later of their data date and their research date.
export const pageDates: Record<string, string> = categories.reduce(
  (dates: Record<string, string>, c: any) => mergePageDates(dates, editorialPageDates(c.slug, editorialFor(c.slug))),
  datesKey ? files[datesKey] : {},
);

/** "YYYY-MM-DD" the page at this path last changed (data or template, see page-dates.mjs), or null if unknown. */
export function modifiedOn(path: string): string | null {
  return lastModified(path, pageDates);
}
