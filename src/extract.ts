import { load } from "cheerio";

export interface Snapshot {
  title: string;
  description: string;
  canonical: string;
  noindex: boolean;
  h1: string[];
  words: number;
  links: string[];
  schemaTypes: string[];
}

const normalise = (text: string) => text.replace(/\s+/g, " ").trim();

function collectTypes(node: unknown, found: Set<string>): void {
  if (Array.isArray(node)) {
    for (const item of node) collectTypes(item, found);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "@type") for (const type of [value].flat()) found.add(String(type));
      else collectTypes(value, found);
    }
  }
}

export function extract(html: string, url: string): Snapshot {
  const $ = load(html);
  const meta = (name: string) =>
    normalise($("meta").filter((_, el) => $(el).attr("name")?.toLowerCase() === name).first().attr("content") ?? "");
  const base = URL.parse($("base[href]").attr("href") ?? "", url)?.href ?? url;

  const schemaTypes = new Set<string>();
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      collectTypes(JSON.parse($(el).text()), schemaTypes);
    } catch {
      // search engines skip broken JSON-LD too
    }
  });

  const links = new Set<string>();
  $("a[href]").each((_, el) => {
    const link = URL.parse($(el).attr("href") ?? "", base);
    if (!link || link.origin !== new URL(url).origin) return;
    link.hash = "";
    links.add(link.href);
  });

  const canonical = $('link[rel="canonical" i]').first().attr("href");
  const snapshot = {
    title: normalise($("title").first().text()),
    description: meta("description"),
    canonical: canonical ? (URL.parse(canonical, base)?.href ?? canonical) : "",
    noindex: /\b(noindex|none)\b/i.test(`${meta("robots")} ${meta("googlebot")}`),
    h1: $("h1").map((_, el) => normalise($(el).text())).get().filter(Boolean),
    links: [...links].sort(),
    schemaTypes: [...schemaTypes].sort(),
  };

  // .text() would glue <p>one</p><p>two</p> into "onetwo"
  $("script, style, noscript, template, svg").remove();
  const text: string[] = [];
  $("body").find("*").addBack().contents().each((_, node) => {
    if (node.type === "text") text.push(node.data);
  });
  const words = normalise(text.join(" "));
  return { ...snapshot, words: words ? words.split(" ").length : 0 };
}
