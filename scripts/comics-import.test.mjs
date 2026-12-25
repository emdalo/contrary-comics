import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeCsv,
  guessDelimiter,
  parsePrice,
  parseTable,
  parseWeight,
} from "../src/lib/comics/import.ts";

test("prices in Belgian and English notation", () => {
  assert.equal(parsePrice("12,50"), 1250);
  assert.equal(parsePrice("€ 1.250,00"), 125000);
  assert.equal(parsePrice("1.250"), 125000);
  assert.equal(parsePrice("12.5"), 1250);
  assert.equal(parsePrice(7), 700);
  assert.equal(parsePrice(""), null);
  assert.equal(parsePrice("ask me"), undefined);
});

test("weight brackets", () => {
  assert.equal(parseWeight("0-1 kg"), "0-1 kg");
  assert.equal(parseWeight("1–2kg"), "1-2 kg");
  assert.equal(parseWeight("0,4"), "0-1 kg");
  assert.equal(parseWeight("3.5"), "2-5 kg");
  assert.equal(parseWeight("40"), undefined);
});

test("a row becomes a comic, and bad cells are reported", () => {
  const { rows, unknownColumns } = parseTable([
    ["title", "Writer", "Price EUR", "Status", "Photo/Video links", "Shelf", "Description"],
    ["Swamp <Thing>", "Alan Moore; Len Wein", "15", "SOLD", "https://x.be/a.jpg", "B2", "a\nb"],
    ["", "", "abc", "maybe", "javascript:alert(1)", "", ""],
    ["", "", "", "", "", "", ""],
  ]);
  assert.deepEqual(unknownColumns, ["Shelf"]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].errors, []);
  assert.deepEqual(rows[0].comic.writers, ["Alan Moore", "Len Wein"]);
  assert.equal(rows[0].comic.status, "sold");
  assert.equal(rows[0].comic.titleHtml, "Swamp &lt;Thing&gt;");
  assert.equal(rows[0].comic.descriptionHtml, "<p>a</p><p>b</p>");
  assert.deepEqual(rows[0].comic.media, [{ url: "https://x.be/a.jpg", kind: "image" }]);
  assert.equal(rows[1].errors.length, 4);
  assert.deepEqual(rows[1].comic.media, []);
});

test("a file without a Title column is refused", () => {
  assert.equal(parseTable([["Name"], ["x"]]).missingTitle, true);
});

test("Excel CSV from a Belgian computer", () => {
  assert.equal(guessDelimiter("Title;Writer;Price EUR\n"), ";");
  assert.equal(guessDelimiter("Title,Writer\n"), ",");
  assert.equal(decodeCsv(new Uint8Array([0x63, 0x61, 0x66, 0xe9]).buffer), "café");
});
