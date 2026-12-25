-- Comics die via de adminpagina's worden ingevoerd.
CREATE TABLE IF NOT EXISTS "comic" (
  "id" text PRIMARY KEY,
  "title" text NOT NULL,
  "titleHtml" text NOT NULL DEFAULT '',
  "series" text NOT NULL DEFAULT '',
  "issue" text NOT NULL DEFAULT '',
  "year" integer,
  "format" text NOT NULL DEFAULT '',
  "publisher" text NOT NULL DEFAULT '',
  "writers" jsonb NOT NULL DEFAULT '[]',
  "artists" jsonb NOT NULL DEFAULT '[]',
  "condition" text NOT NULL DEFAULT '',
  "status" text NOT NULL DEFAULT 'available'
    CHECK ("status" IN ('available', 'reserved', 'sold')),
  "priceCents" integer CHECK ("priceCents" >= 0),
  "pages" integer CHECK ("pages" >= 0),
  "weight" text NOT NULL DEFAULT '',
  "tags" jsonb NOT NULL DEFAULT '[]',
  "descriptionHtml" text NOT NULL DEFAULT '',
  "media" jsonb NOT NULL DEFAULT '[]',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

-- Keuzelijsten. Nieuwe waarden (formulier of CSV/Excel) komen er vanzelf bij.
CREATE TABLE IF NOT EXISTS "comic_option" (
  "kind" text NOT NULL
    CHECK ("kind" IN ('format', 'publisher', 'condition', 'writer', 'artist')),
  "value" text NOT NULL,
  "sort" integer NOT NULL DEFAULT 1000
);
CREATE UNIQUE INDEX IF NOT EXISTS "comic_option_unique" ON "comic_option" ("kind", lower("value"));

INSERT INTO "comic_option" ("kind", "value", "sort") VALUES
  ('format', 'Hardcover', 1),
  ('format', 'Set of single issues', 2),
  ('format', 'Single issue', 3),
  ('format', 'TPB', 4),
  ('format', 'Art book', 5),
  ('publisher', 'Marvel', 1),
  ('publisher', 'DC', 2),
  ('publisher', 'Vertigo', 3),
  ('publisher', 'Image', 4),
  ('publisher', 'Dark Horse', 5),
  ('condition', 'Sealed (original shrink wrap)', 1),
  ('condition', 'New, unsealed', 2),
  ('condition', 'Near Mint', 3),
  ('condition', 'Very Fine', 4),
  ('condition', 'Fine', 5),
  ('condition', 'Very Good', 6),
  ('condition', 'Good', 7),
  ('condition', 'Fair', 8)
ON CONFLICT DO NOTHING;
