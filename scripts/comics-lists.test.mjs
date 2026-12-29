import { test } from "node:test";
import assert from "node:assert/strict";
import { countUse } from "../src/lib/comics/lists.ts";
import { parseWeight } from "../src/lib/comics/import.ts";
import { mergeRates } from "../src/lib/comics/listing.ts";

test("counts how often each value is used, whatever the capitals", () => {
  const options = {
    format: ["Hardcover"],
    publisher: ["Marvel", "Radical"],
    condition: [],
    weight: ["0-1 kg"],
    writer: ["Alan Moore"],
    artist: [],
  };
  const comic = {
    format: "hardcover",
    publisher: "Marvel",
    condition: "",
    weight: "0-1 kg",
    writers: ["Alan Moore"],
    artists: [],
  };
  const lists = countUse(options, [comic, comic]);
  assert.deepEqual(lists.publisher, [
    { value: "Marvel", used: 2 },
    { value: "Radical", used: 0 },
  ]);
  assert.equal(lists.format[0].used, 2);
  assert.equal(lists.writer[0].used, 2);
});

test("reads weights against your own classes, and new ranges", () => {
  const weights = ["0-1 kg", "1-3 kg", "3-10 kg"];
  assert.equal(parseWeight("2,5", weights), "1-3 kg");
  assert.equal(parseWeight("3-10kg", weights), "3-10 kg");
  assert.equal(parseWeight("10-20 kg", weights), "10-20 kg");
  assert.equal(parseWeight("15", weights), undefined);
  assert.equal(parseWeight("heavy", weights), undefined);
});

test("a new weight class starts without shipping costs", () => {
  const rates = mergeRates('{"10-20 kg":{"be":900}}', ["0-1 kg", "10-20 kg"]);
  assert.deepEqual(rates["10-20 kg"], { be: 900, nl: null, eu: null });
  assert.equal(rates["0-1 kg"].be, 560);
  assert.deepEqual(Object.keys(rates), ["0-1 kg", "10-20 kg"]);
});
