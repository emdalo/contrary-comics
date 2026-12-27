import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PROMPT, fillPrompt, parseAnswer } from "../src/lib/comics/prompt.ts";

const options = { format: ["Hardcover", "TPB"], publisher: ["DC"], condition: ["Fine"], writer: [], artist: [] };

test("the prompt gets the drop-down values", () => {
  const prompt = fillPrompt(DEFAULT_PROMPT, options);
  assert.ok(prompt.includes("pick one of: Hardcover | TPB"));
  assert.ok(prompt.includes("0-1 kg | 1-2 kg"));
  assert.ok(!prompt.includes("{{"));
});

test("a chat answer becomes form values", () => {
  const { comic, errors } = parseAnswer(`Here is your comic:
\`\`\`
Title: Watchmen
Series:
**Year:** 1987
- Writer: Alan Moore
Artist: Dave Gibbons; John Higgins
Price EUR: 39,95
Pages: unknown
Description: Twelve issues.
A second paragraph: with a colon.
END
\`\`\`
Controleer: de prijs.`);
  assert.deepEqual(errors, []);
  assert.equal(comic.title, "Watchmen");
  assert.equal(comic.year, "1987");
  assert.deepEqual(comic.writers, ["Alan Moore"]);
  assert.deepEqual(comic.artists, ["Dave Gibbons", "John Higgins"]);
  assert.equal(comic.priceCents, 3995);
  assert.equal(comic.pages, null);
  assert.equal(comic.descriptionHtml, "<p>Twelve issues.</p><p>A second paragraph: with a colon.</p>");
});

test("unreadable values are reported, a second comic is ignored", () => {
  const row = parseAnswer("Title: A\nPrice EUR: 10-15 (estimate)\nTitle: B");
  assert.equal(row.comic.title, "A");
  assert.equal(row.errors.length, 1);
});

test("text without a title is refused", () => {
  assert.equal(parseAnswer("I could not identify this comic."), null);
});

test("field-like lines inside the description stay in the description", () => {
  const { comic } = parseAnswer("Title: A\nDescription: Great.\nCondition: see photos.\nEND");
  assert.equal(comic.condition, "");
  assert.equal(comic.descriptionHtml, "<p>Great.</p><p>Condition: see photos.</p>");
});

test("sales links are read from the answer, in whatever wrapping", () => {
  const { comic, errors } = parseAnswer(`Title: A
Vinted: [my listing](https://www.vinted.be/items/1-a__b)
2dehands: https://www.2dehands.be/seller/view/m123
Marktplaats: geen
eBay:
Description: Text.
END`);
  assert.deepEqual(errors, []);
  assert.deepEqual(comic.saleLinks, {
    vinted: "https://www.vinted.be/items/1-a__b",
    "2dehands": "https://link.2dehands.be/m123",
  });
});
