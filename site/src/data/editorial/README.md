# Editorial research files

A person reads current Reddit threads about a category and writes down what they found here. The site shows it on the
category page and the product pages as a "Researched" section, dated and signed. This is Phase 1 of
`docs/FRESH_DATA_PLAN.md`: content that is current and the site's own, which the archived counts can't be.

Pages without a file look exactly as before.

## How to research a category

1. **Read current threads.** Prefer threads from the last 6–12 months in the category's main subreddits, both
   "which should I buy" threads and long-term reviews. Read them in a browser. Do not scrape or use scripts:
   automated collection breaks Reddit's terms.
2. **Write what you learned, in your own words:**
   - a category summary;
   - a short verdict for each product you have something real to say about, with who it suits and what to watch out
     for;
   - the newer models people now recommend.
3. **Pick a few short quotes** that back up the verdicts.
   - Copy the text exactly and keep it under 300 characters.
   - Link to the comment itself (the comment's "Share > Copy link" address), not the thread.
   - Add the comment's date and subreddit.
   - Never include usernames.
4. **Save the file** as `<category-slug>.json`, for example `vacuum-cleaners.json`. Copy `example.json.sample` to
   start. Product keys are the product page's slug, e.g. `miele-classic-c1` from `/vacuum-cleaners/miele-classic-c1/`.
5. **Check it and open a PR.** Run `npm run build` and `npm test` in `site/`. The build stops with a list of problems
   if anything is wrong. Merging the PR deploys it.

**Updating:** re-read threads, change the text, and set `researched_on` to the new day. The pages' "Updated" date
and the sitemap's `<lastmod>` follow `researched_on`, so change it only when the research really is new.

## Format

| Field | Required | What |
|---|---|---|
| `researched_on` | yes | The day you did the research (`YYYY-MM-DD`), not in the future. |
| `researched_by` | yes | Your name, shown on the pages. |
| `summary` | yes | Category summary. Separate paragraphs with a blank line (`\n\n`). At most 1,500 characters. |
| `threads` | yes, at least 3 | Threads you read: `title`, `url` (the thread link), `subreddit` (no `r/`), `date` (posted). |
| `products` | no | Keyed by product slug: `verdict` (required, at most 1,200 characters), optional `best_for`, `watch_out` and `quotes`. |
| `new_products` | no | Models that aren't ranked yet: `name`, optional `brand`, `note`, and at least one quote. They never get a score, rank or counts. |

**Quote fields:**
- `text`: at most 300 characters, copied exactly.
- `url`: a link to one comment.
- `subreddit`: must match the link.
- `date`: the comment's date, no later than `researched_on`.
- `sentiment`: optional; `positive`, `neutral` or `negative`.

All of these rules are checked by `src/lib/editorial.mjs`, both in the build and in `npm test`.
