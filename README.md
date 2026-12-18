# crawlgap

See what crawlers miss on a page before JavaScript runs.

Google renders JavaScript, but later and not always. Many AI crawlers and link previews don't render it at all. crawlgap loads a page in Chrome and compares the HTML the server sent with the page after JavaScript has run. It then reports what only exists in the second one.

```
$ crawlgap https://example.com/about

https://example.com/about
  words 0 -> 191   links 0 -> 4   (server HTML -> after JavaScript)
  error   content-needs-js: 0 of 191 words (0%) are in the server HTML. Crawlers that do not run JavaScript miss the rest.
  error   canonical-elsewhere: Canonical points to https://example.com/, which asks search engines to index that page instead.
```

## Use

Needs Node 22.18 or newer, and Google Chrome.

```
npm install
npm run build
node dist/cli.js https://example.com
```

- `--json` prints the full report.
- `--strict` makes warnings fail too.

It exits with 1 when it finds a problem, so it can run in CI against a preview URL. Set `CRAWLGAP_BROWSER=msedge` to use Edge.

## What it checks

| Check | Why it matters |
|---|---|
| Words in the server HTML | Crawlers that don't run JavaScript only see these |
| `noindex` removed by JavaScript | Google may stop at `noindex` and never run the script |
| Canonical missing, changed or pointing elsewhere | A wrong canonical can keep a page out of search |
| Title, description, h1, links and structured data | They may be missed if they only exist after JavaScript |

## How it works

- `src/inspect.ts` loads the page once and keeps both the original response and the rendered page.
- `src/extract.ts` turns HTML into a snapshot. Both versions go through the same code.
- `src/compare.ts` is a pure function that turns two snapshots into findings.

## Limits

- It checks the URLs you give it. It does not crawl a site.
- It waits up to 5 seconds for network activity to stop, so very slow content can be missed.
- The 30% and 80% word thresholds are judgement calls, not search engine rules.
