import { chromium, type Browser } from "playwright-core";
import { compare, type Finding } from "./compare.ts";
import { extract, type Snapshot } from "./extract.ts";

export interface Report {
  url: string;
  server: Snapshot;
  rendered: Snapshot;
  findings: Finding[];
}

export const launch = (): Promise<Browser> => chromium.launch({ channel: process.env.CRAWLGAP_BROWSER ?? "chrome" });

export async function inspect(browser: Browser, target: string, timeout = 20_000): Promise<Report> {
  const page = await browser.newPage();
  try {
    const response = await page.goto(target, { waitUntil: "load", timeout });
    if (!response) throw new Error("no response");
    if (!response.ok()) throw new Error(`HTTP ${response.status()}`);
    if (!response.headers()["content-type"]?.includes("html")) throw new Error("not an HTML page");

    const serverHtml = await response.text();
    const url = response.url();
    // pages that poll never go idle
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});

    const server = extract(serverHtml, url);
    const rendered = extract(await page.content(), url);
    const findings = compare(url, server, rendered);
    if (/\b(noindex|none)\b/i.test(response.headers()["x-robots-tag"] ?? "")) {
      findings.unshift({ rule: "noindex-header", severity: "error", message: "The X-Robots-Tag header says noindex." });
    }
    return { url, server, rendered, findings };
  } finally {
    await page.close();
  }
}
