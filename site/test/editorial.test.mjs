// Checks the editorial rules (src/lib/editorial.mjs) and every committed editorial file (src/data/editorial/*.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validateEditorial, applyEditorial, editorialPageDates, mergePageDates, paragraphs } from '../src/lib/editorial.mjs';
import { readEditorialFiles } from '../src/lib/editorial-files.mjs';
import { cleanCategory } from '../src/lib/clean.mjs';

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const EXAMPLE = read('../src/data/editorial/example.json.sample');
const FIXTURE = read('../src/data/fixture/sample-category-two.json');
const TODAY = '2026-12-30';
const copy = () => structuredClone(EXAMPLE);
const problems = (ed, cat = FIXTURE) => validateEditorial(ed, cat, TODAY);
const expectProblem = (ed, pattern) => {
  const errs = problems(ed);
  assert.ok(errs.some((e) => pattern.test(e)), `expected a problem matching ${pattern}, got:\n${errs.join('\n') || '(none)'}`);
};

test('the documented example is valid', () => {
  assert.deepEqual(problems(copy()), []);
});

test('quotes must link to one Reddit comment in the subreddit they name', () => {
  const thread = copy();
  thread.products['example-product-a'].quotes[0].url = 'https://www.reddit.com/r/examplesub/comments/abc124/six_months_with_product_a/';
  expectProblem(thread, /quotes\[0\]\.url: must be a link to one Reddit comment/);
  const other = copy();
  other.products['example-product-a'].quotes[0].url = 'https://example.com/post/1';
  expectProblem(other, /must be a link to one Reddit comment/);
  const wrongSub = copy();
  wrongSub.products['example-product-a'].quotes[0].subreddit = 'anothersub';
  expectProblem(wrongSub, /does not match the link \(r\/examplesub\)/);
  const newFormat = copy();
  newFormat.products['example-product-a'].quotes[0].url = 'https://www.reddit.com/r/examplesub/comments/abc124/comment/def456/';
  assert.deepEqual(problems(newFormat), []);
});

test('quotes are short, dated no later than the research, and never show usernames', () => {
  const long = copy();
  long.products['example-product-a'].quotes[0].text = 'x'.repeat(301);
  expectProblem(long, /301 characters, at most 300/);
  const user = copy();
  user.products['example-product-a'].quotes[0].text = 'As u/someone_here said, it is great.';
  expectProblem(user, /contains a Reddit username/);
  const late = copy();
  late.products['example-product-a'].quotes[0].date = '2026-12-21';
  expectProblem(late, /is after researched_on/);
  const badDate = copy();
  badDate.products['example-product-a'].quotes[0].date = '2026-02-30';
  expectProblem(badDate, /date: must be the comment's date/);
  const twice = copy();
  twice.products['example-product-a'].quotes.push({ ...twice.products['example-product-a'].quotes[0] });
  expectProblem(twice, /quoted twice/);
});

test('research must be dated, signed and rest on at least 3 threads', () => {
  const future = copy();
  future.researched_on = '2027-01-05';
  expectProblem(future, /is in the future/);
  const anon = copy();
  delete anon.researched_by;
  expectProblem(anon, /researched_by/);
  const few = copy();
  few.threads = few.threads.slice(0, 2);
  expectProblem(few, /at least 3 Reddit threads/);
});

test('verdicts must name products that exist, and newer models carry no score', () => {
  const missing = copy();
  missing.products['no-such-product'] = { verdict: 'Text.' };
  expectProblem(missing, /no product with this slug/);
  const scored = copy();
  scored.new_products[0].score = 80;
  expectProblem(scored, /newer models are not scored, so they carry no score/);
  const ranked = copy();
  ranked.new_products[0].name = FIXTURE.products[0].name;
  expectProblem(ranked, /is already ranked/);
  const noQuote = copy();
  noQuote.new_products[0].quotes = [];
  expectProblem(noQuote, /needs at least 1 quote/);
  const typo = copy();
  typo.products['example-product-a'].verdcit = 'oops';
  expectProblem(typo, /unknown field "verdcit"/);
});

test('applyEditorial attaches content, and refuses an invalid file', () => {
  const cat = applyEditorial(FIXTURE, copy(), TODAY);
  assert.equal(cat.editorial.researched_by, 'Your Name');
  assert.equal(cat.editorial.threads[0].date, '2026-11-02', 'threads newest first');
  const a = cat.products.find((p) => p.slug === 'example-product-a');
  assert.equal(a.editorial.researched_on, '2026-12-20');
  assert.equal(cat.products.find((p) => p.slug === 'example-product-b').editorial, undefined);
  assert.equal(FIXTURE.products[0].editorial, undefined, 'the loaded data is not changed');
  assert.equal(applyEditorial(FIXTURE, null), FIXTURE);
  const bad = copy();
  bad.threads = [];
  assert.throws(() => applyEditorial(FIXTURE, bad, TODAY), /Invalid editorial content \(fix src\/data\/editorial\/sample-category-two\.json\)/);
});

test('researched pages are dated by the later of their data date and research date', () => {
  const dates = editorialPageDates('sample-category-two', copy());
  assert.deepEqual(dates, { '/sample-category-two/': '2026-12-20', '/sample-category-two/example-product-a/': '2026-12-20' });
  const merged = mergePageDates({ '/sample-category-two/': '2026-12-25', '/sample-category-two/example-product-a/': '2026-11-01' }, dates);
  assert.deepEqual(merged, { '/sample-category-two/': '2026-12-25', '/sample-category-two/example-product-a/': '2026-12-20' });
  assert.deepEqual(paragraphs('one\n\n two \n\n\nthree'), ['one', 'two', 'three']);
});

test('every committed editorial file is valid against its category', () => {
  const files = readEditorialFiles();
  for (const [slug, ed] of files) {
    const path = new URL(`../src/data/generated/${slug}.json`, import.meta.url);
    assert.ok(existsSync(path), `src/data/editorial/${slug}.json: there is no category "${slug}" in the generated data`);
    // Pages check against the cleaned category, so this does too.
    assert.deepEqual(validateEditorial(ed, cleanCategory(JSON.parse(readFileSync(path, 'utf8')))), [], `src/data/editorial/${slug}.json`);
  }
});
