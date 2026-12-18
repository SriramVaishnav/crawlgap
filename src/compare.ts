import type { Snapshot } from "./extract.ts";

export type Severity = "error" | "warning";
export interface Finding {
  rule: string;
  severity: Severity;
  message: string;
}

const pageKey = (href: string) => {
  const url = URL.parse(href);
  return url ? url.host.replace(/^www\./, "") + url.pathname.replace(/\/$/, "") + url.search : href;
};

export function compare(url: string, server: Snapshot, rendered: Snapshot): Finding[] {
  const findings: Finding[] = [];
  const add = (rule: string, severity: Severity, message: string) => findings.push({ rule, severity, message });

  if (server.noindex && !rendered.noindex) {
    add("noindex-removed-by-js", "error", "The server HTML says noindex and JavaScript removes it. Google may stop before running the JavaScript, so the page can stay out of search.");
  } else if (rendered.noindex) {
    add("noindex", "error", server.noindex ? "The page is noindex." : "JavaScript adds noindex to the page.");
  }

  if (rendered.words >= 50) {
    const share = server.words / rendered.words;
    const detail = `${server.words} of ${rendered.words} words (${Math.round(share * 100)}%) are in the server HTML.`;
    if (share < 0.3) add("content-needs-js", "error", `${detail} Crawlers that do not run JavaScript miss the rest.`);
    else if (share < 0.8) add("content-needs-js", "warning", detail);
  }

  const canonical = rendered.canonical || server.canonical;
  if (server.canonical && rendered.canonical && server.canonical !== rendered.canonical) {
    add("canonical-changed-by-js", "error", `Canonical changes from ${server.canonical} to ${rendered.canonical}.`);
  }
  if (!canonical) add("canonical-missing", "warning", "The page has no canonical URL.");
  else if (pageKey(canonical) !== pageKey(url)) {
    add("canonical-elsewhere", "error", `Canonical points to ${canonical}, which asks search engines to index that page instead.`);
  }

  for (const [field, label] of [["title", "title"], ["description", "meta description"]] as const) {
    if (!rendered[field]) add(`${field}-missing`, "warning", `The page has no ${label}.`);
    else if (!server[field]) add(`${field}-needs-js`, "warning", `The ${label} only exists after JavaScript runs.`);
    else if (server[field] !== rendered[field]) add(`${field}-changed-by-js`, "warning", `The ${label} changes from "${server[field]}" to "${rendered[field]}".`);
  }

  if (!server.h1.length && rendered.h1.length) add("h1-needs-js", "warning", `The h1 "${rendered.h1[0]}" only exists after JavaScript runs.`);

  const serverLinks = new Set(server.links);
  const hidden = rendered.links.filter((link) => !serverLinks.has(link));
  if (hidden.length) add("links-need-js", "warning", `${hidden.length} of ${rendered.links.length} internal links only exist after JavaScript runs, for example ${hidden[0]}.`);

  const lateTypes = rendered.schemaTypes.filter((type) => !server.schemaTypes.includes(type));
  if (lateTypes.length) add("schema-needs-js", "warning", `Structured data added by JavaScript: ${lateTypes.join(", ")}.`);

  return findings;
}
