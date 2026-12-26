import { test } from "node:test";
import assert from "node:assert/strict";
import { browse, entries, search, sortComics } from "../src/lib/comics/catalog.ts";

const comic = (title, writers, extra = {}) => ({
  title,
  series: "",
  format: "Hardcover",
  publisher: "Marvel",
  writers,
  artists: [],
  tags: [],
  status: "available",
  priceCents: 100,
  ...extra,
});
const comics = [
  comic("The Sandman", ["Neil Gaiman"], { publisher: "Vertigo" }),
  comic("Weapon X", ["Barry Windsor-Smith"], { priceCents: 50 }),
  comic("100 Bullets", ["Brian Azzarello", "various"], { status: "sold" }),
];
const titles = (list) => list.map((c) => c.title);

test("writers are filed by surname, 'various' is not a name", () => {
  const names = entries(comics, "writer");
  assert.deepEqual(
    names.map((e) => [e.letter, e.name]),
    [
      ["A", "Brian Azzarello"],
      ["G", "Neil Gaiman"],
      ["W", "Barry Windsor-Smith"],
    ],
  );
});

test("browsing by letter, name and publisher", () => {
  assert.deepEqual(titles(browse(comics, { by: "title", letter: "S" })), ["The Sandman"]);
  assert.deepEqual(titles(browse(comics, { by: "title", letter: "#" })), ["100 Bullets"]);
  assert.deepEqual(titles(browse(comics, { by: "writer", letter: "W" })), ["Weapon X"]);
  assert.deepEqual(titles(browse(comics, { by: "writer", value: "neil gaiman" })), ["The Sandman"]);
  assert.deepEqual(titles(browse(comics, { by: "publisher", value: "Vertigo" })), ["The Sandman"]);
});

test("sold copies go last, whatever the order", () => {
  assert.deepEqual(titles(sortComics(comics, "title")), ["The Sandman", "Weapon X", "100 Bullets"]);
  assert.deepEqual(titles(sortComics(comics, "price-asc")), ["Weapon X", "The Sandman", "100 Bullets"]);
});

test("search looks at names too", () => {
  assert.deepEqual(titles(search(comics, "gaiman sand")), ["The Sandman"]);
  assert.deepEqual(search(comics, " "), []);
});
