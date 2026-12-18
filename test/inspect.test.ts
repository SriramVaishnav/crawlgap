import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import type { Browser } from "playwright-core";
import { inspect, launch } from "../src/inspect.ts";

const body = "word ".repeat(100);
const pages: Record<string, string> = {
  "/spa": `<title>App</title><div id="root"></div><script>document.getElementById("root").innerHTML = "<h1>Hello</h1><p>${body}</p><a href='/next'>next</a>"</script>`,
  "/ssr": `<title>Page</title><meta name="description" content="d"><link rel="canonical" href="/ssr"><h1>Hello</h1><p>${body}</p>`,
};
const server = createServer((req, res) => {
  const html = pages[req.url ?? ""];
  res.writeHead(html ? 200 : 404, { "content-type": "text/html" }).end(html ?? "Not found");
});
let browser: Browser;
let origin: string;

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server.close();
});

test("finds content that only exists after JavaScript runs", async () => {
  const report = await inspect(browser, `${origin}/spa`);
  assert.equal(report.server.words, 0);
  assert.equal(report.rendered.words, 102);
  const rules = report.findings.map((f) => f.rule);
  for (const rule of ["content-needs-js", "h1-needs-js", "links-need-js"]) assert.ok(rules.includes(rule), rule);
});
test("passes a server-rendered page", async () => {
  assert.deepEqual((await inspect(browser, `${origin}/ssr`)).findings, []);
});
test("rejects error pages instead of auditing them", async () => {
  await assert.rejects(inspect(browser, `${origin}/missing`), /HTTP 404/);
});
