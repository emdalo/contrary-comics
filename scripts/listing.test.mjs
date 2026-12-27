import assert from "node:assert/strict";
import test from "node:test";
import {
  amount,
  DEFAULT_RATES,
  listingDescription,
  mergeRates,
  parseAmount,
} from "../src/lib/comics/listing.ts";
import { WEIGHTS } from "../src/lib/comics/model.ts";

test("description keeps its paragraphs", () => {
  assert.equal(
    listingDescription("<p>Dark &amp; gothic.</p><p><strong>Seven</strong> issues.</p>"),
    "Dark & gothic.\n\nSeven issues.",
  );
  assert.equal(listingDescription("<ul><li>a</li><li>b</li></ul>"), "- a\n- b");
});

test("amounts are written and read with a comma", () => {
  assert.equal(amount(3900), "39");
  assert.equal(amount(1175), "11,75");
  assert.equal(amount(560), "5,60");
  assert.equal(amount(null), "");
  assert.equal(parseAmount("€ 11,75"), 1175);
  assert.equal(parseAmount("5.6"), 560);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("free"), undefined);
});

test("saved rates replace the built-in ones, broken ones are ignored", () => {
  const rates = mergeRates(JSON.stringify({ "0-1 kg": { nl: 990 } }));
  assert.equal(rates["0-1 kg"].nl, 990);
  assert.equal(rates["0-1 kg"].be, DEFAULT_RATES["0-1 kg"].be);
  assert.deepEqual(Object.keys(mergeRates("not json")), [...WEIGHTS]);
  assert.deepEqual(mergeRates(null), DEFAULT_RATES);
});
