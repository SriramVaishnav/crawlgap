import assert from "node:assert/strict";
import { test } from "node:test";
import { compare } from "../src/compare.ts";
import type { Snapshot } from "../src/extract.ts";

const URL_ = "https://example.com/about";
const page = (over: Partial<Snapshot> = {}): Snapshot => ({
  title: "About", description: "About us", canonical: URL_, noindex: false, h1: ["About"], words: 200, links: [], schemaTypes: [], ...over,
});
const rules = (server: Snapshot, rendered: Snapshot) => compare(URL_, server, rendered).map((f) => f.rule);

test("a server-rendered page is clean", () => assert.deepEqual(rules(page(), page()), []));
test("www and trailing slashes do not count as a different canonical", () => {
  const same = page({ canonical: "https://www.example.com/about/" });
  assert.deepEqual(rules(same, same), []);
});
test("a canonical to the homepage is an error", () => {
  const home = page({ canonical: "https://example.com/" });
  assert.deepEqual(rules(home, home), ["canonical-elsewhere"]);
});
test("missing server content is an error below 30% and a warning below 80%", () => {
  assert.equal(compare(URL_, page({ words: 10 }), page())[0]?.severity, "error");
  assert.equal(compare(URL_, page({ words: 100 }), page())[0]?.severity, "warning");
});
test("removing noindex with JavaScript is reported", () => {
  assert.deepEqual(rules(page({ noindex: true }), page()), ["noindex-removed-by-js"]);
});
test("reports links and schema that need JavaScript", () => {
  assert.deepEqual(rules(page(), page({ links: ["https://example.com/a"], schemaTypes: ["Article"] })), ["links-need-js", "schema-needs-js"]);
});
