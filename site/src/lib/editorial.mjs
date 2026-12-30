// Hand-researched editorial content ("Phase 1" of docs/FRESH_DATA_PLAN.md): a person reads current Reddit threads about
// a category and writes verdicts, with short quotes they picked by hand. One file per category in
// src/data/editorial/<category-slug>.json; the format and workflow are in src/data/editorial/README.md.
//
// This module has no file access, so the pages (src/lib/data.ts), the sitemap (astro.config.mjs) and the tests all use
// the same rules. editorial-files.mjs reads the files from disk for the last two.
//
// What it enforces, so a mistake fails the build rather than reaching the site:
//   - every quote is short, links to a Reddit comment in the subreddit it names, is dated, and has no username in it;
//   - every product verdict names a product that exists in the category;
//   - newer models carry no score, rank or counts (they have not been scored, and the site never invents a score);
//   - dates are real days, not in the future, and quotes are not dated after the research.

/** Longest quote, in characters: these are short excerpts with a link to the full comment, never whole comments. */
export const MAX_QUOTE_CHARS = 300;
/** Fewest threads a category's research must list, so a verdict always rests on more than one discussion. */
export const MIN_THREADS = 3;
/** Longest category summary and product verdict, in characters. */
export const MAX_SUMMARY_CHARS = 1500;
export const MAX_VERDICT_CHARS = 1200;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
// https://www.reddit.com/r/<sub>/comments/<post id>/<slug>/<comment id>/ or .../comments/<post id>/comment/<comment id>/
const COMMENT_URL = /^https:\/\/(?:www\.|old\.)?reddit\.com\/r\/([A-Za-z0-9_]+)\/comments\/[a-z0-9]+\/[^/?#]+\/[a-z0-9]+\/?(?:\?[^#]*)?$/;
const THREAD_URL = /^https:\/\/(?:www\.|old\.)?reddit\.com\/r\/([A-Za-z0-9_]+)\/comments\/[a-z0-9]+(?:\/[^/?#]*)?\/?(?:\?[^#]*)?$/;
// "u/name" or "/u/name": the site never shows Reddit usernames.
const USERNAME = /(?:^|[^A-Za-z0-9_])\/?u\/[A-Za-z0-9_-]{3,}/;
// Fields a newer, unscored model must not have: they would show numbers the site has not measured.
const SCORE_FIELDS = ['score', 'rank', 'opinions', 'positive', 'neutral', 'negative', 'share_positive', 'share_negative'];

const ALLOWED = {
  file: ['researched_on', 'researched_by', 'summary', 'threads', 'products', 'new_products'],
  thread: ['title', 'url', 'subreddit', 'date'],
  quote: ['text', 'url', 'subreddit', 'date', 'sentiment'],
  product: ['verdict', 'best_for', 'watch_out', 'quotes'],
  newProduct: ['name', 'brand', 'note', 'quotes'],
};

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const realDay = (v) => typeof v === 'string' && DATE.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function unknownKeys(obj, allowed, where, errors) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) errors.push(`${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
}

function checkText(v, max, where, errors) {
  if (!isText(v)) errors.push(`${where}: must be non-empty text`);
  else {
    if (v.length > max) errors.push(`${where}: ${v.length} characters, at most ${max}`);
    if (USERNAME.test(v)) errors.push(`${where}: contains a Reddit username (u/...); the site never shows usernames`);
  }
}

function checkQuote(q, where, researchedOn, errors) {
  if (!q || typeof q !== 'object' || Array.isArray(q)) return errors.push(`${where}: must be an object`);
  unknownKeys(q, ALLOWED.quote, where, errors);
  checkText(q.text, MAX_QUOTE_CHARS, `${where}.text`, errors);
  const m = typeof q.url === 'string' ? COMMENT_URL.exec(q.url) : null;
  if (!m) errors.push(`${where}.url: must be a link to one Reddit comment (https://www.reddit.com/r/<sub>/comments/<id>/<slug>/<comment id>/), got ${JSON.stringify(q.url)}`);
  if (!isText(q.subreddit)) errors.push(`${where}.subreddit: required, without "r/"`);
  else if (m && m[1].toLowerCase() !== q.subreddit.replace(/^\/?r\//i, '').toLowerCase()) errors.push(`${where}.subreddit: "${q.subreddit}" does not match the link (r/${m[1]})`);
  if (!realDay(q.date)) errors.push(`${where}.date: must be the comment's date as YYYY-MM-DD`);
  else if (realDay(researchedOn) && q.date > researchedOn) errors.push(`${where}.date: ${q.date} is after researched_on (${researchedOn})`);
  if (q.sentiment !== undefined && !['positive', 'neutral', 'negative'].includes(q.sentiment)) errors.push(`${where}.sentiment: positive, neutral or negative`);
}

function checkQuotes(list, where, researchedOn, errors, { min = 0 } = {}) {
  if (list === undefined && min === 0) return;
  if (!Array.isArray(list)) return errors.push(`${where}: must be a list`);
  if (list.length < min) errors.push(`${where}: needs at least ${min} quote${min === 1 ? '' : 's'}`);
  const seen = new Set();
  list.forEach((q, i) => {
    checkQuote(q, `${where}[${i}]`, researchedOn, errors);
    if (q?.url && seen.has(q.url)) errors.push(`${where}[${i}]: the same comment is quoted twice`);
    if (q?.url) seen.add(q.url);
  });
}

/**
 * Problems with one category's editorial file, as a list of messages (empty when it is valid). `cat` is the category's
 * generated data; `today` ("YYYY-MM-DD") is only for tests.
 */
export function validateEditorial(ed, cat, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  const where = `editorial/${cat?.slug ?? '?'}.json`;
  if (!ed || typeof ed !== 'object' || Array.isArray(ed)) return [`${where}: must be a JSON object`];
  unknownKeys(ed, ALLOWED.file, where, errors);

  if (!realDay(ed.researched_on)) errors.push(`${where}.researched_on: the day the research was done, as YYYY-MM-DD`);
  else if (ed.researched_on > today) errors.push(`${where}.researched_on: ${ed.researched_on} is in the future`);
  if (!isText(ed.researched_by)) errors.push(`${where}.researched_by: the name of the person who did the research`);
  checkText(ed.summary, MAX_SUMMARY_CHARS, `${where}.summary`, errors);

  if (!Array.isArray(ed.threads) || ed.threads.length < MIN_THREADS) {
    errors.push(`${where}.threads: list at least ${MIN_THREADS} Reddit threads that were read`);
  } else {
    const seen = new Set();
    ed.threads.forEach((t, i) => {
      const w = `${where}.threads[${i}]`;
      if (!t || typeof t !== 'object') return errors.push(`${w}: must be an object`);
      unknownKeys(t, ALLOWED.thread, w, errors);
      if (!isText(t.title)) errors.push(`${w}.title: required`);
      const m = typeof t.url === 'string' ? THREAD_URL.exec(t.url) : null;
      if (!m) errors.push(`${w}.url: must be a link to a Reddit thread, got ${JSON.stringify(t.url)}`);
      else if (isText(t.subreddit) && m[1].toLowerCase() !== t.subreddit.replace(/^\/?r\//i, '').toLowerCase()) errors.push(`${w}.subreddit: "${t.subreddit}" does not match the link (r/${m[1]})`);
      if (!isText(t.subreddit)) errors.push(`${w}.subreddit: required, without "r/"`);
      if (!realDay(t.date)) errors.push(`${w}.date: the day the thread was posted, as YYYY-MM-DD`);
      else if (realDay(ed.researched_on) && t.date > ed.researched_on) errors.push(`${w}.date: ${t.date} is after researched_on`);
      if (t.url && seen.has(t.url)) errors.push(`${w}: listed twice`);
      seen.add(t.url);
    });
  }

  const products = ed.products ?? {};
  if (typeof products !== 'object' || Array.isArray(products)) errors.push(`${where}.products: must be an object keyed by product slug`);
  else {
    const slugs = new Set((cat?.products ?? []).map((p) => p.slug));
    for (const [slug, v] of Object.entries(products)) {
      const w = `${where}.products["${slug}"]`;
      if (!slugs.has(slug)) { errors.push(`${w}: no product with this slug in ${cat?.slug} (see the product page's address)`); continue; }
      if (!v || typeof v !== 'object' || Array.isArray(v)) { errors.push(`${w}: must be an object`); continue; }
      unknownKeys(v, ALLOWED.product, w, errors);
      checkText(v.verdict, MAX_VERDICT_CHARS, `${w}.verdict`, errors);
      if (v.best_for !== undefined) checkText(v.best_for, 300, `${w}.best_for`, errors);
      if (v.watch_out !== undefined) checkText(v.watch_out, 300, `${w}.watch_out`, errors);
      checkQuotes(v.quotes, `${w}.quotes`, ed.researched_on, errors);
    }
  }

  if (ed.new_products !== undefined) {
    if (!Array.isArray(ed.new_products)) errors.push(`${where}.new_products: must be a list`);
    else {
      const existing = new Set((cat?.products ?? []).map((p) => norm(p.name)));
      ed.new_products.forEach((n, i) => {
        const w = `${where}.new_products[${i}]`;
        if (!n || typeof n !== 'object') return errors.push(`${w}: must be an object`);
        for (const f of SCORE_FIELDS) if (f in n) errors.push(`${w}.${f}: newer models are not scored, so they carry no ${f}`);
        unknownKeys(Object.fromEntries(Object.entries(n).filter(([k]) => !SCORE_FIELDS.includes(k))), ALLOWED.newProduct, w, errors);
        if (!isText(n.name)) errors.push(`${w}.name: required`);
        else if (existing.has(norm(n.name))) errors.push(`${w}.name: "${n.name}" is already ranked; write its verdict under "products" instead`);
        checkText(n.note, MAX_VERDICT_CHARS, `${w}.note`, errors);
        checkQuotes(n.quotes, `${w}.quotes`, ed.researched_on, errors, { min: 1 });
      });
    }
  }
  return errors;
}

/**
 * The category with its editorial content attached: `cat.editorial` (summary, threads, newer models, research date
 * and researcher) and `p.editorial` on each product with a verdict. Throws, listing every problem, if the file is not
 * valid. Returns the category unchanged when it has no editorial file.
 */
export function applyEditorial(cat, ed, today) {
  if (!ed || !cat) return cat;
  const errors = validateEditorial(ed, cat, today);
  if (errors.length) throw new Error(`Invalid editorial content (fix src/data/editorial/${cat.slug}.json):\n  - ${errors.join('\n  - ')}`);
  const by = { researched_on: ed.researched_on, researched_by: ed.researched_by.trim() };
  const products = cat.products.map((p) => (ed.products?.[p.slug] ? { ...p, editorial: { ...ed.products[p.slug], quotes: ed.products[p.slug].quotes ?? [], ...by } } : p));
  return {
    ...cat,
    products,
    editorial: {
      ...by,
      summary: ed.summary,
      threads: [...ed.threads].sort((a, b) => b.date.localeCompare(a.date)),
      new_products: ed.new_products ?? [],
    },
  };
}

/**
 * The day each researched page last changed, from its editorial file: the category page and each product page with a
 * verdict, keyed by path like page_dates.json ({ "/vacuum-cleaners/": "2027-01-10", ... }).
 */
export function editorialPageDates(slug, ed) {
  if (!ed || !realDay(ed.researched_on)) return {};
  const dates = { [`/${slug}/`]: ed.researched_on };
  for (const p of Object.keys(ed.products ?? {})) dates[`/${slug}/${p}/`] = ed.researched_on;
  return dates;
}

/** Page dates with the later of the two dates for each path. */
export function mergePageDates(base, extra) {
  const out = { ...base };
  for (const [path, d] of Object.entries(extra)) if (!out[path] || d > out[path]) out[path] = d;
  return out;
}

/** "a paragraph\n\nanother" -> ["a paragraph", "another"]. */
export function paragraphs(text) {
  return String(text ?? '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
}
