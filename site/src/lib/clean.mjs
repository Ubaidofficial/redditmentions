// Content clean-up applied to each category's generated data when it is loaded, before any page, the sitemap
// (astro.config.mjs) or the tests see it, so they all judge the same content. It removes repetition the archive
// introduced and the builder did not catch:
//
//  1. The same Reddit comment shown on several product pages. The archive often attached one brand-wide comment
//     ("I love my BOB") to every model of a brand. Each such quote now stays on the one product it names most
//     specifically (or, when it names none of them, the most discussed of them) and is dropped from the others.
//     A product left with too few quotes then falls under the thin-page rule in indexing.mjs, which is the point:
//     its page had little that was its own.
//  2. One comment shown under two praised/criticised points of the same product (or as both praise and complaint).
//     It stays under the first point and is removed from the rest.
//  3. "What Redditors said comparing them" quotes that do not name the other product. The builder matched a single
//     short word ("2" for the Instinct 2, "pro" for the Liberty 4 Pro) anywhere in the comment, so "Instinct 3 ...
//     Apple Watch Ultra 2" counted as naming the Instinct 2. A short or generic word must now follow the word before
//     it in the product's name ("instinct 2", "4 pro"). scripts/build_site_data.py applies the same rule.
//
//  4. Quotes the archive cut off mid-sentence get an ellipsis ("…") at the cut, so they read as excerpts rather than
//     broken text.
//
// Apart from that ellipsis, quotes are only removed, never reworded, and the clean-up is idempotent.

const STOP = new Set('a an and the of for with in to by on'.split(' '));

// Words that say nothing about which product a comment means (mirrors GENERIC in scripts/build_site_data.py).
const GENERIC = new Set(`a an and the of for with in to by on new gen series edition model version plus pro max ultra mini lite air
plus se s x xl one two black white red blue grey gray silver green pink wireless bluetooth true earbuds earbud earphones
headphones buds noise cancelling canceling anc robot vacuum vacuums cleaner cleaners mop mopping self empty emptying base
station cordless corded stick upright canister bagless bagged handheld stroller strollers pram jogging travel system
lightweight double twin single monitor monitors gaming curved ultrawide inch hz hdr oled led ips qd smart watch watches
tracker trackers fitness gps band sport active complete premium`.split(/\s+/));

/** Lowercase ASCII words, '+' as "plus" (mirrors norm() in scripts/build_site_data.py). */
export function norm(s) {
  return (s ?? '')
    .replace(/[™®©℠]/g, '')
    .normalize('NFKD')
    .replace(/\+/g, ' plus ')
    .replace(/&/g, ' and ')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** A product's name words in order, without its brand or stop words ("Garmin Instinct 2" -> instinct, 2). */
export function nameSeq(p) {
  const brand = new Set(norm(p.brand).split(' '));
  return norm(p.name).split(' ').filter((t) => t && !brand.has(t) && !STOP.has(t));
}

// A word too short or too common to identify a product on its own: "2", "pro", "nc", "max" (but not "aer" or "955").
const weak = (t) => /^\d{1,2}$/.test(t) || t.length <= 2 || GENERIC.has(t);

/**
 * Whether `text` names a word of `seq` (a product's name words) from `wanted`. A weak word only counts right after the
 * word before it in the name ("instinct 2", "4 pro"; a digit may carry one letter: "instinct 2s").
 */
function namesWord(text, seq, wanted) {
  const words = norm(text).split(' ');
  const set = new Set(words);
  for (const t of wanted) {
    if (!weak(t)) {
      if (set.has(t)) return true;
      continue;
    }
    const i = seq.indexOf(t);
    const prev = i > 0 ? seq[i - 1] : null;
    if (!prev) continue;
    const same = /^\d+$/.test(t) ? (w) => w === t || new RegExp(`^${t}[a-z]$`).test(w) : (w) => w === t;
    for (let k = 1; k < words.length; k++) if (words[k - 1] === prev && same(words[k])) return true;
  }
  return false;
}

/**
 * True if a comment about one product also names `other`: a word only the other's name has, plus (when the two share
 * a model line, like "liberty") a word of that line, so "pro" alone is not enough.
 */
export function namesOther(text, self, other) {
  const a = nameSeq(self);
  const b = nameSeq(other);
  const otherOnly = b.filter((t) => !a.includes(t));
  if (!otherOnly.length || !namesWord(text, b, otherOnly)) return false;
  const base = a.filter((t) => b.includes(t) && !/^\d+$/.test(t) && t.length >= 3);
  if (!base.length) return true;
  const set = new Set(norm(text).split(' '));
  return base.some((t) => set.has(t));
}

// How specifically a quote is about product `p` among `group` (the products showing it): 2 if the comment names a
// word only p's name has among them, 1 if the thread title does, 0 otherwise.
function specificity(q, p, group) {
  const seq = nameSeq(p);
  const others = new Set(group.filter((x) => x !== p).flatMap(nameSeq));
  const own = seq.filter((t) => !others.has(t) && !(GENERIC.has(t) && t.length > 3));
  if (!own.length) return 0;
  if (namesWord(q.text, seq, own)) return 2;
  if (q.thread && namesWord(q.thread, seq, own)) return 1;
  return 0;
}

const key = (q) => `${q.url ?? ''}|${norm(q.text).slice(0, 80)}`;

/** The quote text with "…" where the archive cut it: before a lowercase start, after an unfinished end. */
export function excerpt(text) {
  let t = (text ?? '').trim();
  if (!t) return t;
  if (/^[a-z]/.test(t) && !/^(i|i'm|i've|i'd|i'll)\b/.test(t)) t = '…' + t;
  if (!/[.!?"'’”)…:;]$/.test(t) && !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]$/u.test(t)) t = t.replace(/[,\s-]+$/, '') + '…';
  return t;
}
const withExcerpt = (q) => (q ? { ...q, text: excerpt(q.text) } : q);

/** The category's data with repeated and mismatched quotes removed (see the top of this file). */
export function cleanCategory(cat) {
  if (!cat || !Array.isArray(cat.products) || cat._cleaned) return cat;
  const products = cat.products.map((p) => ({
    ...p,
    quotes: [...(p.quotes ?? [])],
    likes: (p.likes ?? []).map((x) => ({ ...x })),
    dislikes: (p.dislikes ?? []).map((x) => ({ ...x })),
  }));

  // 1. One product per quote across the category.
  const holders = new Map(); // key -> { quote, products: Set }
  for (const p of products) {
    const shown = [...p.quotes, ...[...p.likes, ...p.dislikes].map((x) => x.quote).filter(Boolean)];
    for (const q of shown) {
      const k = key(q);
      if (!holders.has(k)) holders.set(k, { quote: q, products: new Set() });
      holders.get(k).products.add(p);
    }
  }
  const owner = new Map(); // key -> product slug that keeps it
  for (const [k, { quote, products: set }] of holders) {
    if (set.size < 2) continue;
    const group = [...set];
    const ranked = group
      .map((p) => ({ p, s: specificity(quote, p, group) }))
      .sort((x, y) => y.s - x.s || y.p.opinions - x.p.opinions || x.p.rank - y.p.rank);
    owner.set(k, ranked[0].p.slug);
  }
  const keep = (p, q) => !owner.has(key(q)) || owner.get(key(q)) === p.slug;

  for (const p of products) {
    p.quotes = p.quotes.filter((q) => keep(p, q));
    // 2. Each quote under at most one praised/criticised point of the product.
    const seen = new Set();
    for (const point of [...p.likes, ...p.dislikes]) {
      if (!point.quote) continue;
      const k = key(point.quote);
      if (!keep(p, point.quote) || seen.has(k)) delete point.quote;
      else seen.add(k);
    }
  }

  // 3. Comparison quotes must name the other product.
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const comparisons = (cat.comparisons ?? []).map((c) => {
    const A = bySlug.get(c.a);
    const B = bySlug.get(c.b);
    if (!A || !B) return c;
    const quotes = (c.quotes ?? []).filter((q) => {
      const self = q.about === A.slug ? A : q.about === B.slug ? B : null;
      return !!self && namesOther(q.text, self, self === A ? B : A);
    });
    return { ...c, quotes };
  });

  // 4. Mark cut-off quotes.
  for (const p of products) {
    p.quotes = p.quotes.map(withExcerpt);
    for (const point of [...p.likes, ...p.dislikes]) if (point.quote) point.quote = withExcerpt(point.quote);
  }
  for (const c of comparisons) c.quotes = (c.quotes ?? []).map(withExcerpt);

  return { ...cat, products, comparisons, _cleaned: true };
}
