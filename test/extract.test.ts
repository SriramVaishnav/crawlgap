import assert from "node:assert/strict";
import { test } from "node:test";
import { extract } from "../src/extract.ts";

const URL_ = "https://example.com/blog/post";

test("counts visible words only and keeps adjacent elements apart", () => {
  const page = extract("<body><p>one</p><p>two</p><script>ignored code</script><noscript>turn on js</noscript></body>", URL_);
  assert.equal(page.words, 2);
});

test("resolves relative canonicals and links, and drops external links and fragments", () => {
  const page = extract('<link rel="canonical" href="/blog/post"><a href="../about#team">a</a><a href="/about">b</a><a href="https://other.com">c</a><a href="mailto:a@b.c">d</a>', URL_);
  assert.equal(page.canonical, URL_);
  assert.deepEqual(page.links, ["https://example.com/about"]);
});

test("reads nested schema types and ignores invalid JSON-LD", () => {
  const page = extract('<script type="application/ld+json">{"@graph":[{"@type":"Article","author":{"@type":"Person"}}]}</script><script type="application/ld+json">{oops</script>', URL_);
  assert.deepEqual(page.schemaTypes, ["Article", "Person"]);
});

test("detects noindex in robots and googlebot tags", () => {
  assert.equal(extract('<meta name="ROBOTS" content="NOINDEX, follow">', URL_).noindex, true);
  assert.equal(extract('<meta name="googlebot" content="none">', URL_).noindex, true);
  assert.equal(extract('<meta name="robots" content="index, follow">', URL_).noindex, false);
});
