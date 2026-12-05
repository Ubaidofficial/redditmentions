// Topics people shop by ("battery life", "easy folding"...), matched against the free-text praise points in the
// data ("Excellent long battery life", "Effortless One-Handed Folding"). The points come from the original site's
// summaries and are worded differently from product to product, so they are grouped here by keyword.
//
// Used for "Best <category> for <topic>" picks on category pages and for "where they differ" on comparison pages.
// Only praise points are matched: a product counts for a topic when one of its most-praised points is about it.

export type Theme = { key: string; label: string; re: RegExp };

const VALUE: Theme = { key: 'value', label: 'value for money', re: /value|afford|budget|cheap|for the (cost|price)/i };
const DURABILITY: Theme = { key: 'durability', label: 'durability', re: /durab|longevity|long-lasting|sturd/i };

const BY_CATEGORY: Record<string, Theme[]> = {
  'wireless-earbuds': [
    { key: 'anc', label: 'noise cancelling', re: /noise cancel|\banc\b/i },
    { key: 'sound', label: 'sound quality', re: /sound|audio|bass/i },
    { key: 'fit', label: 'comfort and fit', re: /\bfit\b|comfort/i },
    { key: 'battery', label: 'battery life', re: /battery/i },
    { key: 'calls', label: 'calls', re: /\bcall|microphone|\bmic\b/i },
    VALUE,
  ],
  'fitness-trackers': [
    { key: 'battery', label: 'battery life', re: /battery/i },
    { key: 'gps', label: 'GPS accuracy', re: /\bgps\b/i },
    { key: 'hr', label: 'heart-rate tracking', re: /heart rate|\bhrv?\b/i },
    { key: 'comfort', label: 'comfort', re: /comfort|lightweight/i },
    { key: 'sleep', label: 'sleep tracking', re: /sleep/i },
    DURABILITY,
    VALUE,
  ],
  'robot-vacuums': [
    { key: 'mop', label: 'mopping', re: /mop/i },
    { key: 'pets', label: 'pet hair', re: /\bpets?\b|\bhair|tangle/i },
    { key: 'nav', label: 'navigation and obstacle avoidance', re: /navigat|mapping|obstacle|avoid/i },
    { key: 'dock', label: 'hands-off cleaning with a self-emptying dock', re: /self-empty|self-clean|self-mainten|dock|fully automat/i },
    DURABILITY,
    VALUE,
  ],
  'ultrawide-monitors': [
    { key: 'gaming', label: 'gaming', re: /gaming|refresh/i },
    { key: 'work', label: 'productivity and multitasking', re: /productiv|multitask|real estate|screen space|partition/i },
    { key: 'picture', label: 'picture quality and HDR', re: /oled|contrast|blacks|colou?r|hdr|brightness/i },
    { key: 'clarity', label: 'text clarity and resolution', re: /text clarity|resolution|5k2k|dual 4k/i },
    { key: 'sim', label: 'sim racing and flight sims', re: /sim racing|flight sim/i },
    VALUE,
  ],
  'vacuum-cleaners': [
    { key: 'suction', label: 'suction and deep cleaning', re: /suction|deep clean|cleaning performance/i },
    { key: 'pets', label: 'pet hair', re: /\bpets?\b/i },
    { key: 'repair', label: 'easy repairs and parts', re: /repair|parts|maintenance/i },
    { key: 'filter', label: 'filtration and allergies', re: /filtr|allerg|air quality|hygien/i },
    { key: 'quiet', label: 'quiet operation', re: /quiet/i },
    DURABILITY,
    VALUE,
  ],
  'baby-strollers': [
    { key: 'fold', label: 'easy folding', re: /fold/i },
    { key: 'terrain', label: 'rough terrain and jogging', re: /terrain|jog|running|rough|snow|gravel/i },
    { key: 'travel', label: 'travel', re: /travel|airplane|lightweight|compact|portable/i },
    { key: 'newborn', label: 'newborns', re: /newborn|bassinet|lay-flat|lie-flat|lays completely flat/i },
    { key: 'older', label: 'older and taller children', re: /older|taller|heavier/i },
    { key: 'ride', label: 'smooth, easy pushing', re: /smooth|maneuver|easy to push|easy-to-push/i },
    DURABILITY,
    VALUE,
  ],
};

/** The topics for a category (value for money and durability where no category-specific list exists). */
export function themesFor(category: string): Theme[] {
  return BY_CATEGORY[category] ?? [DURABILITY, VALUE];
}

/** The product's praise point that matches a topic, or null. */
export function praisedFor(p: any, theme: Theme): any | null {
  return (p.likes ?? []).find((l: any) => theme.re.test(l.title)) ?? null;
}

/**
 * "Best for <topic>" picks: for each topic, the best-ranked of `products` praised for it, with the praise point and
 * how many of the products share it. Topics praised for fewer than `min` products are left out (a pick out of one
 * says nothing). Most widely praised topics first.
 */
export function bestFor(category: string, products: any[], min = 2) {
  return themesFor(category)
    .map((theme) => {
      const praised = products
        .map((p) => ({ p, point: praisedFor(p, theme) }))
        .filter((x) => x.point)
        .sort((a, b) => a.p.rank - b.p.rank);
      return { theme, praised };
    })
    .filter((x) => x.praised.length >= min)
    .sort((a, b) => b.praised.length - a.praised.length || a.praised[0].p.rank - b.praised[0].p.rank);
}

/** Topics each of two products is praised for: shared, only the first, only the second. */
export function themeSplit(category: string, a: any, b: any) {
  const both: Theme[] = [], onlyA: Theme[] = [], onlyB: Theme[] = [];
  for (const t of themesFor(category)) {
    const x = !!praisedFor(a, t), y = !!praisedFor(b, t);
    if (x && y) both.push(t);
    else if (x) onlyA.push(t);
    else if (y) onlyB.push(t);
  }
  return { both, onlyA, onlyB };
}
