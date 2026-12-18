#!/usr/bin/env node
import { parseArgs, styleText } from "node:util";
import { inspect, launch, type Report } from "./inspect.ts";

const HELP = `Usage: crawlgap <url...> [--json] [--strict]

Shows what crawlers miss on a page before JavaScript runs.

  --json     print the full report as JSON
  --strict   exit with 1 on warnings too, not only errors
  --help     show this message

Exit codes: 0 clean, 1 problems found, 2 a page could not be checked`;

function print({ url, server, rendered, findings }: Report): void {
  console.log(`\n${styleText("bold", url)}`);
  console.log(`  words ${server.words} -> ${rendered.words}   links ${server.links.length} -> ${rendered.links.length}   (server HTML -> after JavaScript)`);
  if (!findings.length) console.log(styleText("green", "  No gaps found"));
  for (const { severity, rule, message } of findings) {
    console.log(`  ${styleText(severity === "error" ? "red" : "yellow", severity.padEnd(7))} ${rule}: ${message}`);
  }
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { json: { type: "boolean" }, strict: { type: "boolean" }, help: { type: "boolean" } },
  });
  if (values.help || !positionals.length) {
    console.log(HELP);
    return values.help ? 0 : 2;
  }

  const reports: Report[] = [];
  let failed = false;
  const browser = await launch();
  try {
    for (const target of positionals) {
      try {
        const report = await inspect(browser, /^https?:\/\//i.test(target) ? target : `https://${target}`);
        reports.push(report);
        if (!values.json) print(report);
      } catch (error) {
        failed = true;
        console.error(`${target}: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (values.json) console.log(JSON.stringify(reports, null, 2));
  if (failed) return 2;
  return reports.some((r) => r.findings.some((f) => values.strict || f.severity === "error")) ? 1 : 0;
}

main().then(
  (code) => { process.exitCode = code; },
  (error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 2; },
);
