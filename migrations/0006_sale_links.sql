-- Links naar dezelfde strip op andere verkoopplatformen: {"vinted": "https://…"}.
ALTER TABLE "comic" ADD COLUMN "saleLinks" jsonb NOT NULL DEFAULT '{}'::jsonb;
