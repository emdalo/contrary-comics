import assert from "node:assert/strict";
import test from "node:test";
import { exportTable, htmlToText } from "../src/lib/comics/export.ts";
import { COLUMNS, parseTable } from "../src/lib/comics/import.ts";
import { EMPTY_COMIC } from "../src/lib/comics/model.ts";

const comic = {
  ...EMPTY_COMIC,
  id: "1",
  title: "Curse of the Spawn #1-7",
  issue: "1-7",
  year: "1996-1997",
  writers: ["Alan McElroy"],
  artists: ["Dwayne Turner", "Danny Miki"],
  condition: "Very Fine",
  priceCents: 3950,
  descriptionHtml: "<p>Dark &amp; gothic.</p><p><strong>Seven</strong> issues.</p>",
  media: [{ url: "https://example.com/a.jpg", kind: "image" }],
  saleLinks: { vinted: "https://www.vinted.be/items/1" },
};

test("description becomes readable lines", () => {
  assert.equal(htmlToText(comic.descriptionHtml), "Dark & gothic.\nSeven issues.");
  assert.equal(htmlToText("<ul><li><p>a</p></li><li>b</li></ul>"), "- a\n- b");
});

test("an export can be read by the bulk import again", () => {
  const table = exportTable([comic]);
  assert.equal(table[0].length, COLUMNS.length);
  assert.equal(table[1].length, COLUMNS.length);
  const { rows, unknownColumns } = parseTable(table.map((r) => r.map((v) => v ?? "")));
  assert.deepEqual(unknownColumns, []);
  const [row] = rows;
  assert.deepEqual(row.errors, []);
  for (const key of ["title", "issue", "year", "writers", "artists", "condition", "priceCents"])
    assert.deepEqual(row.comic[key], comic[key], key);
  assert.deepEqual(row.comic.media, comic.media);
  assert.deepEqual(row.comic.saleLinks, comic.saleLinks);
});
