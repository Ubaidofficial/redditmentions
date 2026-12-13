# redditmentions

Research toolkit for **redditrecs.com**, a site (2024–2026) that ranked products by
analysing Reddit comments. It shut down on 2 Nov 2026. These scripts recover its archived
pages from the Wayback Machine and turn them into spreadsheets, to study how the site was
structured before building something similar.

## What was found

- **7,597 archived pages**: 5,724 product ("model") pages, 902 filter / "best for X" pages,
  461 brand pages, 54 category pages and 456 other pages
- **44 product categories** (action cameras, air purifiers, espresso machines, robot vacuums, …)
- Each product page embeds its full data as JSON (`__NUXT_DATA__`): every Reddit comment used,
  with username, subreddit, thread, date and permalink, plus sentiment counts, like/dislike
  summaries with quotes, Amazon prices and "best for" use-case definitions

## Usage

Run on your own computer (needs direct access to web.archive.org), Python 3.8+:

```bash
pip3 install requests beautifulsoup4
```

Download pages into `pages/` (resumable; Ctrl+C is safe):

```bash
caffeinate -i python3 scrape_fast.py --skip-brand     # macOS: caffeinate keeps the Mac awake
```

Options: `--workers N` (default 4), `--gap S` (minimum seconds between requests, default 0.5),
`--skip-brand` (brand pages are downloaded last anyway).

Turn downloaded pages into CSVs in `output/` (can run while downloading):

```bash
python3 extract.py
```

| File | Contents |
|---|---|
| `categories.csv` | the 44 categories |
| `models.csv` | one row per product: brand, opinion count, sentiment, lowest price, Amazon link |
| `opinions.csv` | every Reddit comment with permalink, subreddit, date, extracted quote |
| `summary_points.csv` | like/dislike summaries with quotes |
| `use_cases.csv` | "best for X" definitions and top picks |
| `listings.csv` | all price listings |

Category, filter and brand pages are saved as decoded JSON in `output/json/` until their
format is added to the extractor.

Summarise the data (which categories had the most Reddit discussion, top products,
subreddits, use cases):

```bash
python3 analyze.py
```

Writes `output/report.md`, `category_summary.csv`, `top_products.csv`, `subreddits.csv`
and a compact `report_summary.json`. Product scores are a Wilson lower bound on the
positive/negative split, our own ranking rather than RedditRecs' original order.

Recover RedditRecs' own ranking order (#1, #2, #3 ...):

```bash
python3 rankings.py
```

Writes `output/rankings.csv` (every list with its ranked products), `ranking_lists.csv`
(one row per list), `category_meta.csv` (Reddit users and threads analysed per category)
and `use_case_evidence.csv` (Reddit snippets behind each "best for" use case). Rankings
come from the filter pages and from the overall top 5 embedded in series pages; category
and `/lists` pages were rendered in the browser, so their archived copies hold no rankings.

`python3 inspect_pages.py` writes `output/page_shapes.json`, a small map of how category,
filter, series and list pages are structured (used to build the ranking extractor).

## Notes

- Only snapshots taken **before 2026-11-02** are used. After that date every URL returned a
  "has shut down" page.
- archive.org throttles fast clients; the downloader backs off automatically. If it is
  throttled constantly, stop it, wait 30–60 minutes and restart with `--gap 1` or `--workers 2`.
- Amazon links contain the original site's affiliate tag (`redditrecs-g-20`); replace it if
  links are ever reused.
- The Reddit comments belong to their authors, and the summaries and rankings are the original
  site's work. Use the data for research; republishing it as-is carries copyright risk.
- Reddit announced in Sept 2026 that its public API will close by March 2027, so a new site
  will need a licensed data source.

## Curating the rankings

`scripts/curation.json` holds the editable rules the data builder applies: `exclude` drops products that
are years old, and `families` merges variants of one product line into a single entry (and can rename
long retailer titles). Each rule is a regular expression tested against the product's normalised name.
After a run the builder prints "possible duplicates" it could not merge, so you can add rules for them.
Entries that combine several products show "Includes N other variants" and list them on their page.

### Filling in missing praise and complaints

Some products have opinions but no summarised praise or complaints in the archive. The builder can ask an AI model
to fill only those empty sides from the product's own comments (`scripts/ai_points.py`). With a
[Command Code](https://commandcode.ai) API key (its Provider API needs a plan with API access, or pay-as-you-go
credits) nothing needs installing:

```bash
export COMMANDCODE_API_KEY=...     # in your terminal only; never commit it
./scripts/update-data.sh --ai-points
```

It calls `https://api.commandcode.ai/provider/v1` with the model `deepseek/deepseek-v4-flash` by default;
`COMMANDCODE_MODEL` picks another (if the model is not accepted, the run stops and lists the ones offered). A key from
DeepSeek's own platform works the same way with `DEEPSEEK_API_KEY` (default model `deepseek-v4-pro`). With both keys
set, Command Code is used; `--ai-provider deepseek|commandcode|claude` chooses explicitly. Claude needs
`pip3 install anthropic` and `ant auth login` (or `ANTHROPIC_API_KEY`).

The model proposes up to four points per side and names the comments that back each one. The builder keeps a point only
if those comments exist, have the right sentiment (praise from positive comments, complaints from negative or neutral
ones) and come from at least 3 different Redditors and at least 3% of the product's Redditors. The quote shown is one of
those comments, copied unchanged. Pages with such points say so and link to the methodology.

Results are cached in `output/ai_points.json` on your Mac, so later runs without `--ai-points` reuse them for free and
re-check them against the current data. With `--ai-points`, only products that are new or whose comments changed are
sent again; `--refresh-ai-points` re-asks for all of them. A bad key or an empty balance stops the run with the
provider's message; what was done so far stays cached. Each run prints how many products were filled and how many
API calls it made.

Products merged by a `families` rule also redirect from their old web addresses to the merged page, so links and
search results keep working. `distinct` lists products the duplicate check flags that are really separate models
(for example a Pro and a non-Pro version), so the build stops reporting them.

`rename` gives one product a shorter display name. Its old web address then redirects to the new one
automatically (the builder writes `site/public/_redirects`, which Cloudflare reads), so existing links and
search results keep working. After a run the builder also lists any product names over 50 characters, so you
can add `rename` rules for the ones that read badly.

## Website (AskTheSubs)

`site/` is a static [Astro](https://astro.build) site, served by Cloudflare Workers with static assets
(`site/wrangler.jsonc`). The brand name, tagline, disclaimer and affiliate settings live in
`site/src/config.ts`.

Build the data for the six launch categories (robot vacuums, baby strollers, fitness trackers,
ultrawide monitors, wireless earbuds, vacuum cleaners) from the CSVs in `output/`:

```bash
python3 scripts/build_site_data.py
```

This merges duplicate products, recomputes sentiment from the opinion rows (one vote per Redditor),
ranks by a confidence score, keeps a few short quotes with links to the original comments and writes
`site/src/data/generated/`. That folder is committed so GitHub Actions can build the real site (see Publishing); rebuild it with `./scripts/update-data.sh`.
Without it the site builds from a clearly marked sample fixture and is set to `noindex`.

```bash
cd site
npm install
npm run dev        # preview at http://localhost:4321
npm run build      # static output in site/dist
npm run deploy     # build, then deploy with wrangler (needs `npx wrangler login` once)
```

Environment variables (set in `site/.env` or the build environment):

- The Amazon Associates tag is **not** an environment variable: it is the one line in
  `site/affiliate-tag.mjs` (currently `askthesubs-20`), so a stray `.env` value cannot change it.
  Every Amazon link uses it, is marked `rel="sponsored"`, and the affiliate disclosure is shown.
  **Publishing stops if any Amazon link in the built site is missing the tag, carries a different one, or
  an old tag (`redditrecs-g-20`, `reddit-mentions-20`) appears anywhere**: the check is `site/scripts/check-amazon-links.mjs`,
  run by `npm run deploy` and `./scripts/publish.sh` (run it alone with `cd site && npm run check:amazon`
  after a build).
- `PUBLIC_NOINDEX=true`: keep search engines out (previews).
- `PUBLIC_PRODUCT_IMAGES=true`: show the Amazon-hosted product photos stored in the data. Off by default
  (the site shows a drawn illustration per category instead). Use it for noindex previews only, and
  switch to Amazon's official image links once your Associates account is approved: check the Associates
  Program Operating Agreement before showing Amazon's images on a live site.
- More photos: the data builder also asks Amazon for the picture of any product that has an Amazon id but no
  archived photo, and keeps it only if a real 500x500 JPEG comes back. It prints how many photos came from the
  archive and how many from Amazon by product id; answers are remembered in `output/asin_photos.json`.
  `python3 scripts/build_site_data.py --no-asin-photos` skips this, `--refresh-asin-photos` asks again. This uses an
  older Amazon image address that is not documented and could stop working; products then fall back to the
  drawn illustration. The same Associates-terms question as for the other photos applies.

## Indexing and comparison pages

`site/src/lib/indexing.mjs` decides which pages search engines may index, for both the page tags and the sitemap (`isIndexablePath`).
The sitemap lists exactly the pages rendered `index`, and every page left out is `noindex`; there is no separate
sitemap allowlist, so to hold a page back from search, make it `noindex` here. `cd site && npm run build && npm test`
checks the built site against this rule.


- **Repeated quotes are removed before any of this is judged** (`site/src/lib/clean.mjs`, applied when a category is
  loaded, for the pages and the sitemap alike). The archive often attached one brand-wide comment ("I love my BOB")
  to every model of a brand; each such quote now stays on the one product it names most specifically. One comment
  never appears under two praised/criticised points, or again in "The receipts". Comparison quotes must name the other
  product properly: a short word like "2" or "pro" counts only after the word before it in the name ("instinct 2",
  "4 pro"), so "Instinct 3 ... Apple Watch Ultra 2" no longer counts as naming the Instinct 2 (`names_other` in the
  builder applies the same rule). Quotes cut off mid-sentence are shown with "…". A product page left with fewer than
  3 quotes of its own then counts as thin, below.
- **Thin product pages** (fewer than 40 Redditors, or fewer than 3 usable quotes) are built and linked but carry
  `noindex, follow` and never go in the sitemap. Change the thresholds there.
- **Comparison pages** (`/<category>/compare/<a>-vs-<b>/`) are built only for pairs Reddit actually compares: at least
  5 Redditors and 3 threads in common, and either a quote that names both products or 15+ shared Redditors, but
  not pairs where 70% or more of the smaller product's Redditors are shared (the archive cannot tell those apart; the
  build lists them so you can merge true duplicates). Each
  product keeps its 6 strongest pairs (`build_comparisons` in `scripts/build_site_data.py`). They are `noindex` until
  their path is added to `INDEXED_COMPARISONS`, which also puts them in the sitemap, so they can be released in batches.

## Page dates, structured data and llms.txt

- **Page dates.** `build_site_data.py` fingerprints the data each page shows and records the day it last changed in
  `output/page_dates.json` (history, on your machine) and `site/src/data/generated/page_dates.json` (for the site). A page's
  date moves only when its data changes, so rebuilding unchanged data keeps the old dates. That date is used for the
  sitemap's `<lastmod>`, the "Updated" line on ranking, product and comparison pages, and `dateModified` in structured
  data. Search engines ignore `<lastmod>` when it is just the build date, which is why it is not used. Template-only
  changes do not move the dates. Pages with no recorded date (for example `/contact/`) get no `<lastmod>`.
  The sitemap index dates the sitemap by its newest page date or `SITEMAP_RULES_CHANGED` in
  `site/src/lib/indexing.mjs`, whichever is later: update that date when a rule change adds or drops sitemap pages.
- **Structured data.** `site/src/layouts/Base.astro` puts one connected graph on every page (Organization, WebSite and the
  page itself with its date). Pages add their own FAQ, breadcrumb and item-list nodes through the `jsonld` prop and set
  `pageType` (`CollectionPage` for rankings, `AboutPage`, `ContactPage`). There is deliberately no `Product` /
  `AggregateRating` markup: Google's review-snippet rules require ratings collected from users on your own site, and
  these scores come from Reddit.
- **`/llms.txt`** (`site/src/pages/llms.txt.ts`) is a plain-text guide for AI assistants: what the site is, how rankings
  work, and links to each ranking, its top 10 indexable products and the released comparisons. It is built from the
  same data, so it stays current. Whether a given assistant reads it is not something we can confirm.

## Titles and descriptions

Keyword research (OpenSEO, Nov 2026) and the keywords redditrecs.com ranked for shaped the search titles:

- **Category pages:** `Best <name> According to Reddit (<year>): N Ranked`. `SEARCH_NAMES` in `site/src/config.ts` swaps in
  the words searchers use where they differ from the category name (fitness trackers -> "Fitness Trackers & Running
  Watches"). Descriptions name the top picks and the subreddits the opinions come from.
- **Product pages:** `<name> Reddit Review: N% Positive, N Redditors`. Most searches are the bare product name, so
  the name comes first, without a trailing " Series" or a bracketed note (`searchName` in `site/src/lib/seo.ts`).
- **Comparison pages:** `<A> vs <B>: Which Does Reddit Prefer?`, with B shortened the way people search ("Garmin
  Instinct 2 vs 3", "Soundcore Liberty 4 NC vs Liberty 4 Pro"; `shortVs` in `site/src/lib/seo.ts`). Descriptions state
  which one Reddit favours.
- **Home page:** targets "reddit product reviews" and "reddit recommendations".

## Publishing

Publishing is automatic (GitHub Actions, `.github/workflows/`):

- **Every pull request** builds the site and checks every Amazon link (`CI` workflow, check name `build`). Pull
  requests opened by Claude merge themselves once that check passes (auto-merge).
- **Every push to `main`**, including a merged pull request, builds and deploys the site to Cloudflare (`Deploy`
  workflow). It refuses to deploy without the real data, because the sample-data build is set to noindex.
  This job runs on our own VPS (a self-hosted runner with the label `askthesubs-deploy`); the site itself is still
  served by Cloudflare. Pull-request checks stay on GitHub's runners, so code from forks never runs on the VPS.

**Setting up the VPS runner** (once, or again after rebuilding the server): in GitHub, open Settings > Actions >
Runners > New self-hosted runner and copy the registration token, then on the VPS run
`sudo bash scripts/setup-vps-runner.sh <TOKEN>`. It installs the runner as a systemd service under its own
`ghrunner` user. If the runner is offline, deploys wait in the queue until it is back; to deploy without it, change
`runs-on` in `.github/workflows/deploy.yml` back to `ubuntu-latest`, or use `./scripts/publish.sh`.

The generated data (`site/src/data/generated/`) and `site/public/_redirects` are committed to the repository, so the
workflows can build the real site. They only change when you rebuild them on your Mac, after editing
`scripts/curation.json` or the CSVs:

```bash
./scripts/update-data.sh
```

It rebuilds the data, commits it to `main` and pushes; the push deploys the site. The page-date history stays in
`output/page_dates.json` on your Mac, so always rebuild there.

Settings the deploy uses: `PUBLIC_PRODUCT_IMAGES=true` and `PUBLIC_NOINDEX=false`, set in `.github/workflows/deploy.yml`
(edit them there; `site/.env` only affects builds on your Mac). The workflow needs the repository secret
`CLOUDFLARE_API_TOKEN`.

`./scripts/publish.sh` still deploys straight from your Mac if GitHub Actions is ever unavailable. First time only:
`cd site && npx wrangler login`.
