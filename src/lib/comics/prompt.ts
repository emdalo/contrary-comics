/** The "ask an AI" prompt, and reading its answer back into the form. Pure, tested with `node --test`. */
import { parseTable, type ImportRow } from "./import.ts";
import { SALE_SITES, WEIGHTS, type Options } from "./model.ts";

export const DEFAULT_PROMPT = `You are helping me catalogue one comic book (or one set) for my webshop. I will upload photos of it: front cover, back cover, spine, the page with the publishing details, and any damage.

Identify the exact edition, then look up the missing facts online if you can search. Reply in English.

Rules:
- Never guess facts. If you cannot confirm something, leave the value empty after the colon.
- Writer, artist, publisher, year and page count must match this exact edition, not another printing.
- Separate several writers, artists or tags with ";".
- Format: pick one of: {{FORMATS}}
- Publisher: use one of these if it fits: {{PUBLISHERS}}
- Condition: pick one of: {{CONDITIONS}}. Judge only what the photos show. When in doubt, choose the lower grade.
- Weight: pick one of: {{WEIGHTS}}. This is the parcel as shipped: the comics plus about 0.4 kg of cardboard packaging (an estimate based on format and page count is fine).
- Price EUR: one number only, a realistic asking price for a second-hand copy in this condition in Belgium or the Netherlands.
- Year: one year, or a range for a set, such as 1988-1990.
- ISBN: only if you can read it in my photos (usually on the back cover or the page with the publishing details). Copy it exactly, never look one up or guess it. Leave it empty otherwise.
- Vinted, 2dehands, Marktplaats, eBay: only copy links to my own listings that I paste in this chat, each on its own line, exactly as I gave them. Never search for, guess or build a link. No link from me means an empty line. If you can open my listing, take my asking price from it for Price EUR.
- Description: English, 80 to 130 words, three short paragraphs without headings or labels, following the first three steps of AIDA:
  1. Attention: one or two sentences that hook a collector with the most interesting true thing about this book.
  2. Interest: what is in it (issues collected, creators, story) and why that matters.
  3. Desire: why this particular copy is worth owning: edition, condition, what the photos show, including flaws.
  Use only facts you could confirm. Never write "rare", "limited", "first" or a print run unless you can name the source. No invented urgency, no "add to cart". Write it yourself, do not copy publisher or shop texts.

Answer with exactly this block, inside a code block, in this order:

Title:
Series:
Issue:
Year:
ISBN:
Format:
Publisher:
Writer:
Artist:
Condition:
Price EUR:
Tags:
Pages:
Weight:
Vinted:
2dehands:
Marktplaats:
eBay:
Description:
END

After the block, tell me in Dutch what I should double-check, which sources you used for the facts and the price, and which extra photo you need if something is unclear.`;

export function fillPrompt(template: string, options: Options): string {
  const values: Record<string, readonly string[]> = {
    FORMATS: options.format,
    PUBLISHERS: options.publisher,
    CONDITIONS: options.condition,
    WEIGHTS: options.weight?.length ? options.weight : WEIGHTS,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (whole, key: string) =>
    values[key] ? values[key].join(" | ") : whole,
  );
}

const FIELDS = [
  "Title",
  "Series",
  "Issue",
  "Year",
  "ISBN",
  "Format",
  "Publisher",
  "Writer",
  "Artist",
  "Condition",
  "Price EUR",
  "Tags",
  "Pages",
  "Weight",
  ...SALE_SITES.map((site) => site.label),
  "Description",
];
const FIELD_LINE = new RegExp(`^(${FIELDS.join("|")})\\s*:(.*)$`, "i");
const NOTHING = /^(unknown|n\/a|none|-+|—|\?+)?$/i;

/**
 * Read "Field: value" lines from a chat answer. Text around the block, markdown
 * bold and list bullets are ignored. Returns null when there is no Title line.
 */
export function parseAnswer(answer: string, weights?: readonly string[]): ImportRow | null {
  const values = new Map<string, string>();
  let field = "";
  for (const raw of answer.split(/\r?\n/)) {
    const line = raw.replace(/\*\*|__/g, "").trim();
    if (/^END$/.test(line) || line.startsWith("```")) {
      if (values.size) break;
      continue;
    }
    let match = FIELD_LINE.exec(line.replace(/^(?:[-*•]|\d+\.)\s+/, ""));
    // Description is the last field: "Condition: ..." inside it is just text.
    if (field === "Description" && match && match[1].toLowerCase() !== "title") match = null;
    if (match) {
      const name = FIELDS.find((f) => f.toLowerCase() === match[1].toLowerCase())!;
      // A second "Title:" means a second comic: keep the first one.
      if (name === "Title" && values.has("Title")) break;
      field = name;
      // A chat often dresses a link up as [text](url) or <url>: keep the address only.
      const isLink = SALE_SITES.some((site) => site.label === name);
      values.set(
        field,
        isLink ? (/https?:\/\/[^\s<>()[\]`]+/.exec(raw)?.[0] ?? "") : match[2].trim(),
      );
    } else if (field === "Description" && line) {
      values.set(field, `${values.get(field)}\n${line}`);
    }
  }
  if (!values.get("Title")) return null;
  const filled = [...values].filter(([, value]) => !NOTHING.test(value.trim()));
  return (
    parseTable([filled.map(([name]) => name), filled.map(([, value]) => value)], weights).rows[0] ??
    null
  );
}
