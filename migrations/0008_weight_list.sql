-- Weight classes become an editable list, like format and publisher.
ALTER TABLE "comic_option" DROP CONSTRAINT IF EXISTS "comic_option_kind_check";
ALTER TABLE "comic_option" ADD CONSTRAINT "comic_option_kind_check"
  CHECK ("kind" IN ('format', 'publisher', 'condition', 'writer', 'artist', 'weight'));

INSERT INTO "comic_option" ("kind", "value", "sort") VALUES
  ('weight', '0-1 kg', 1),
  ('weight', '1-2 kg', 2),
  ('weight', '2-5 kg', 3),
  ('weight', '5-10 kg', 4)
ON CONFLICT DO NOTHING;
