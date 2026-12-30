# Fresh data plan for askthesubs.com

Draft, 2026-12-30. Nothing here is built yet. Each phase needs the owner's go-ahead.

## Why

- **All of the site's content comes from someone else's archive.** The comments, opinion labels and most praise/complaint points were recovered from redditrecs.com's archived pages (README). That site closed on 2026-11-02.
- **The data is old and can't get newer.** The newest comment is from June 2026, and most products' newest comment is from about February 2026. Products released since then are missing.
- **Traffic collapsed after Google's December updates.** Impressions fell from about 200/day to near zero on 2026-12-14, during the December 2026 core update (Dec 2–18) and spam update (from Dec 8). The pages stayed indexed.
  - The cause is not confirmed.
  - SEO coverage of those updates (not Google itself) reports that scaled, templated sites lost the most.
- **Google has pre-announced a January 2027 core update** that it says will evaluate content "including freshness".
- **PR #35 (2026-12-30) made some low-risk fixes.** It narrowed the indexed pages to 134 well-evidenced products, removed the year from titles, and named the data source. It doesn't fix the underlying problem: no new or original data.

**Goal:** pages whose content is current, the site's own, and useful beyond what a Reddit search gives. Size of the site matters less than this.

## The blocker: getting Reddit data legally

These points come mostly from third-party reporting. Several of the sources sell Reddit data access, so they have a stake in the story. Check Reddit's own Data API Terms and Help Center before relying on any of it.

- **Commercial use needs a contract.** Using Reddit's Data API commercially reportedly needs Reddit's written approval. askthesubs earns Amazon affiliate commissions, so it is commercial use. The free tier is for non-commercial use only.
- **Self-service access has ended.** Since November 2025 (the "Responsible Builder Policy"), API access reportedly needs explicit approval.
- **New public requests have closed.** Reddit reportedly stopped accepting new public Data API access requests on 2026-10-31. Remaining public access reportedly ends in March 2027, with removals starting 2027-01-12.
- **Pricing is not published.** The only per-call price Reddit has published is $0.24 per 1,000 calls, from its 2023 announcement. Current contract pricing for a small site is unknown.
- **The terms limit how data can be used.** They were reportedly updated on 2026-07-20 to forbid using or keeping data beyond the approved use case.

**Consequence:** an automated pipeline of fresh Reddit comments for this site is only clean with a commercial agreement with Reddit. Whether Reddit would sign one with a small affiliate site, and at what price, is unknown.

## Options

| Option | Fresh Reddit data? | Legal risk | Cost / effort | Verdict |
|---|---|---|---|---|
| A. Commercial agreement with Reddit | Yes, automated | Low, if the contract covers this use | Unknown price; approval uncertain | **Apply now.** It's the only clean route to automated data. |
| B. Third-party "Reddit API" resellers | Yes | Unclear: depends on how the reseller gets the data and what it may pass on | Pay per call | **Avoid** unless a reseller shows a licence from Reddit that covers this use. |
| C. Scraping reddit.com | Yes | High: against Reddit's User Agreement. Reddit has taken legal action against scrapers before. | Low money, high risk | **No.** |
| D. Human editorial research: a person reads current threads, writes verdicts and quotes short excerpts with links | Yes, at small scale | Lower; short attributed quotes may count as quotation, but that is a legal judgement, not mine | A few hours per category per refresh | **Do this first**, on 2 categories. |
| E. Other public sources with open APIs (for example, Hacker News via Algolia) | No, not Reddit | Depends on each source's terms | Medium | Weak fit for a site called "askthesubs" and for these categories. Not now. |

## Recommended plan

### Phase 0: decisions and applications (owner, this week)

1. **Decide whether the site stays Reddit-only.** The name and brand assume it does.
2. **Apply to Reddit for commercial Data API access.** Describe the real use: aggregate opinion counts, short quotes linking to the original comments, no usernames, no model training. Approval and price decide whether Phase 2 can happen.
3. **Check Search Console > Security & Manual actions.** A manual action would change the whole plan.
4. **Decide on the existing redditrecs.com data.** Keep it while new data replaces it, or take it down sooner. This is a rights question; get advice if unsure.

### Phase 1: two categories, rebuilt by hand (about 2–4 weeks; needs a person to research)

**Categories:** start with the two Google already indexes best, fitness watches (35 of 40 pages indexed) and vacuum cleaners (34 of 37).

1. **A person researches each category.** Read the current threads (2026 and later) in the main subreddits. Then write:
   - a short verdict per top product, saying who it suits, the common complaints, and what changed in 2026;
   - which new models people now recommend.

   This first-hand synthesis is the part Google's helpful-content guidance rewards and the archive can't supply. It needs a person, because collecting it automatically is option C.
2. **Every quote is picked by hand.** Each one is short, links to its comment and has its date. No usernames.
3. **Add new products that people discuss, with no score.** Mark them "newer model, not yet scored" until they have enough opinions. Never invent a score.
4. **Show the date honestly.** Each page says "Researched <date>" and when the archive's counts end. The "Updated" date moves only when this research changes the page.
5. **What I would build for this phase:**
   - an `editorial/<category>.json` file holding verdicts, picked quotes (text, permalink, date, subreddit), new products and research dates;
   - the builder merges that file over the archive data, so the site's page code stays mostly as it is;
   - checks that every editorial quote has a permalink and a date and no username, and that unscored products show no score.

   I'd estimate 1–2 PRs. Templates change only where the new sections show.
6. **Indexing:** the researched pages stay indexed. The other categories stay as they are until they are rebuilt or removed.

### Phase 2: automated pipeline (only if Reddit approves Phase 0's application)

1. **Collector:** fetch comments only through the approved API, within its rate limits, and keep data only for the approved use. Store comment id, permalink, date, subreddit and text. Store no usernames, except a one-way hash if needed to count each Redditor once.
2. **Extraction:** an AI model labels each comment with the product mentioned and positive, neutral or negative. Spot-check samples by hand, and publish the error rate on the methodology page.
3. **Same output files as today:** the collector writes `models.csv`, `opinions.csv` and `summary_points.csv` with the columns `scripts/build_site_data.py` already reads (for example `model_slug`, `sentiment`, `comment_date`, `comment_permalink`, `subreddit`).
   - The site, the Wilson scoring and the existing checks in `scripts/ai_points.py` (at least 3 Redditors behind each point, quotes copied unchanged) keep working.
   - The builder hashes or drops `reddit_username` before anything reaches the site, as it does now.
4. **Refresh monthly.** Products with no comments in the last 12 months get flagged. Page dates follow the data, as `page_dates.json` already does.
5. **Retire the archive data** once each category has enough fresh opinions, then drop the redditrecs.com wording from the methodology page.
6. **Costs can't be estimated yet.** They depend on Reddit's contract price, how many calls a refresh needs and the AI model chosen. I'd measure one category's refresh before committing to all six.

### Phase 3: measure and decide (after each change has been live 4–8 weeks)

- **Measure** impressions and clicks for the rebuilt categories against the untouched ones in Search Console. Pages are compared by section, as in the weekly checks.
- **If the researched categories recover and the others don't,** rebuild more categories.
- **If nothing recovers,** reconsider the site: fewer categories, or a different angle.

## Risks and unknowns

- **Reddit may refuse, or price access beyond what affiliate income can pay.** Then Phase 1's manual approach is the ceiling, so the site would have to stay small.
- **Traffic may not come back.** Google doesn't say what a core update rewards. Recovery can take until a later core update, and is not guaranteed even after the changes.
- **Phase 1 needs regular human time.** Without a person to research, it doesn't happen. Automating it means scraping, which is ruled out.
- **The old data's rights question is unresolved,** and it applies to every page that still uses the archive.

## Sources

The sources below were read on 2026-12-30. Third-party claims about Reddit are unverified against Reddit's own pages.

- **Google:**
  - [core updates](https://developers.google.com/search/updates/core-updates)
  - [creating helpful content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- **December 2026 updates:**
  - [Search Engine Journal: December 2026 core update complete](https://www.searchenginejournal.com/google-december-2026-core-update-complete/602140/)
  - [Search Engine Journal: December 2026 spam update](https://www.searchenginejournal.com/google-december-2026-spam-update/600601/)
- **January 2027 update:**
  - [Search Engine Journal: January 2027 core update](https://www.searchenginejournal.com/google-january-2027-core-update/601905/)
  - [Search Engine Watch: freshness](https://searchenginewatch.com/google-pre-announces-january-2027-core-update-focused-on-content-freshness/)
- **Reddit API changes and terms:**
  - [CPO Magazine: Reddit's 2026 API changes](https://www.cpomagazine.com/digital/reddits-2026-api-changes-what-enterprise-data-and-privacy-teams-need-to-know/)
  - [Social Fetch: Reddit API key 2026–2027](https://www.socialfetch.dev/guides/how-to-get-a-reddit-api-key)
  - [Ayewatch: what closed and what still works](https://ayewatch.ai/blog/reddit-api-changes-monitoring-tools)
  - [redditapis.com: Oct 31 cutoff](https://www.redditapis.com/blogs/reddit-data-api-october-31-cutoff-2026). This is a reseller with a commercial interest.
  - [DEV Community: Reddit API pricing in 2026](https://dev.to/pikacho/reddit-api-pricing-in-2026-the-free-tier-commercial-access-and-what-a-real-pull-costs-4b2k)
  - Reddit's own terms, for authoritative wording: https://www.redditinc.com/policies/data-api-terms
