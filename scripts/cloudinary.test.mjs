import assert from "node:assert/strict";
import { test } from "node:test";
import { cloudinary, signature, uploadPermit } from "../src/lib/comics/cloudinary.server.ts";

test("signature matches the example in Cloudinary's documentation", () => {
  const params = {
    timestamp: "1315060510",
    public_id: "sample_image",
    eager: "w_400,h_300,c_pad|w_260,h_200,c_crop",
  };
  assert.equal(signature(params, "abcd"), "bfd09f95f331f558cbd1320e67aa8d488770583e");
});

test("reads CLOUDINARY_URL and never puts the secret in the permit", () => {
  assert.equal(cloudinary(""), null);
  assert.throws(() => cloudinary("https://example.com"));
  const config = cloudinary("cloudinary://123:s3cr3t@demo");
  assert.deepEqual(config, { cloudName: "demo", apiKey: "123", apiSecret: "s3cr3t" });
  const permit = uploadPermit(config, 1_700_000_000_000);
  assert.equal(permit.url, "https://api.cloudinary.com/v1_1/demo/auto/upload");
  assert.equal(permit.fields.timestamp, "1700000000");
  assert.ok(!JSON.stringify(permit).includes("s3cr3t"));
});
