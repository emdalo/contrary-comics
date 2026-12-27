import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeCsv,
  guessDelimiter,
  parsePrice,
  additionsFor,
  parseTable,
  parseWeight,
  parseYear,
} from "../src/lib/comics/import.ts";
import { matchPhotos } from "../src/lib/comics/photos.ts";
import { publicLink } from "../src/lib/comics/model.ts";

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

test("a year or a range of years", () => {
  assert.equal(parseYear(1989), "1989");
  assert.equal(parseYear("1988 – 1990"), "1988-1990");
  assert.equal(parseYear(""), "");
  assert.equal(parseYear("around 1990"), undefined);
});

test("photo names are kept apart from web links", () => {
  const { rows } = parseTable([
    ["Title", "Photo/Video links"],
    ["A", "hellblazer; C:\\Users\\Dave\\IMG_1.jpg; https://x.be/a.jpg"],
  ]);
  assert.deepEqual(rows[0].errors, []);
  assert.deepEqual(rows[0].photos, ["hellblazer", "IMG_1.jpg"]);
  assert.equal(rows[0].comic.media.length, 1);
});

test("photos are matched by name or by the start of the name", () => {
  const files = ["hb-10.jpg", "HB-2.JPG", "hb2-1.jpg", "IMG_1.jpg", "hb (1).png"];
  assert.deepEqual(matchPhotos(["hb"], files), { found: [4, 1, 0], missing: [] });
  assert.deepEqual(matchPhotos(["img_1", "nope"], files), { found: [3], missing: ["nope"] });
  assert.deepEqual(matchPhotos(["wx"], ["wx-pe-1.jpg", "wx-1.jpg"]).found, [1]);
});

test("photo names ignore capitals and spaces around dashes", () => {
  const files = ["hell 14 - 17.jpg", "S&T 1 - 4.jpg", "hell 9, 11, 12, 13.jpg"];
  assert.deepEqual(matchPhotos(["Hell 14-17", "s&t 1 - 4", "hell 9, 11, 12, 13"], files), {
    found: [0, 1, 2],
    missing: [],
  });
});

test("sales links come from their own columns", () => {
  const { rows } = parseTable([
    ["Title", "Vinted", "eBay"],
    ["A", "https://www.vinted.be/items/1", "ebay"],
  ]);
  assert.deepEqual(rows[0].comic.saleLinks, { vinted: "https://www.vinted.be/items/1" });
  assert.equal(rows[0].errors.length, 1);
});

test("a saved comic only gets what it lacks", () => {
  const [row] = parseTable([
    ["Title", "Vinted", "eBay", "Photo/Video links"],
    ["Akira", "https://vinted.be/items/1", "", "akira"],
  ]).rows;
  const saved = { media: [], saleLinks: {} };
  assert.deepEqual(additionsFor(row, saved), { photos: true, links: ["Vinted"] });
  const done = {
    media: [{ url: "https://x.test/a.jpg", kind: "image" }],
    saleLinks: { vinted: "https://vinted.be/items/1", ebay: "https://ebay.be/2" },
  };
  assert.deepEqual(additionsFor(row, done), { photos: false, links: [] });
});

test("a seller-only link becomes the public one", () => {
  assert.equal(
    publicLink("https://www.2dehands.be/seller/view/m2473230909"),
    "https://link.2dehands.be/m2473230909",
  );
  assert.equal(
    publicLink("https://www.marktplaats.nl/seller/view/m2479863027"),
    "https://link.marktplaats.nl/m2479863027",
  );
  const other = "https://www.vinted.be/items/1-akira";
  assert.equal(publicLink(other), other);
});
