/** The "ask an AI" prompt, and reading its answer back into the form. Pure, tested with `node --test`. */
import { parseTable, type ImportRow } from "./import.ts";
import { WEIGHTS, type Options } from "./model.ts";

export const DEFAULT_PROMPT = `You are helping me catalogue one comic book (or one set) for my webshop. I will upload photos of it: front cover, back cover, spine, the page with the publishing details, and any damage.

Identify the exact edition, then look up the missing facts online if you can search. Reply in English.

Rules:
- Never guess facts. If you cannot confirm something, leave the value empty after the colon.
- Writer, artist, publisher, year and page count must match this exact edition, not another printing.
- Separate several writers, artists or tags with ";".
- Format: pick one of: {{FORMATS}}
- Publisher: use one of these if it fits: {{PUBLISHERS}}
- Condition: pick one of: {{CONDITIONS}}. Judge only what the photos show. When in doubt, choose the lower grade.
- Weight: pick one of: {{WEIGHTS}} (an estimate based on format and page count is fine).
- Price EUR: one number only, a realistic asking price for a second-hand copy in this condition in Belgium or the Netherlands.
- Description: 3 to 6 sentences for buyers: what the story is, why it is worth reading or collecting, and any visible flaws. Write it yourself, do not copy publisher or shop texts. No hype.

Answer with exactly this block, inside a code block, in this order:

Title:
Series:
Issue:
Year:
Format:
Publisher:
Writer:
Artist:
Condition:
Price EUR:
Tags:
Pages:
Weight:
Description:
END

After the block, tell me in Dutch what I should double-check, which sources you used for the facts and the price, and which extra photo you need if something is unclear.`;

export function fillPrompt(template: string, options: Options): string {
  const values: Record<string, readonly string[]> = {
    FORMATS: options.format,
    PUBLISHERS: options.publisher,
    CONDITIONS: options.condition,
    WEIGHTS,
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
  "Format",
  "Publisher",
  "Writer",
  "Artist",
  "Condition",
  "Price EUR",
  "Tags",
  "Pages",
  "Weight",
  "Description",
];
const FIELD_LINE = new RegExp(`^(${FIELDS.join("|")})\\s*:(.*)$`, "i");
const NOTHING = /^(unknown|n\/a|none|-+|—|\?+)?$/i;

/**
 * Read "Field: value" lines from a chat answer. Text around the block, markdown
 * bold and list bullets are ignored. Returns null when there is no Title line.
 */
export function parseAnswer(answer: string): ImportRow | null {
  const values = new Map<string, string>();
  let field = "";
  for (const raw of answer.split(/\r?\n/)) {
    const line = raw.replace(/\*\*|__/g, "").trim();
    if (/^END$/.test(line) || line.startsWith("```")) {
      if (values.size) break;
      continue;
    }
    const match = FIELD_LINE.exec(line.replace(/^(?:[-*•]|\d+\.)\s+/, ""));
    if (match) {
      const name = FIELDS.find((f) => f.toLowerCase() === match[1].toLowerCase())!;
      // A second "Title:" means a second comic: keep the first one.
      if (name === "Title" && values.has("Title")) break;
      field = name;
      values.set(field, match[2].trim());
    } else if (field === "Description" && line) {
      values.set(field, `${values.get(field)}\n${line}`);
    }
  }
  if (!values.get("Title")) return null;
  const filled = [...values].filter(([, value]) => !NOTHING.test(value.trim()));
  return parseTable([filled.map(([name]) => name), filled.map(([, value]) => value)]).rows[0] ?? null;
}
