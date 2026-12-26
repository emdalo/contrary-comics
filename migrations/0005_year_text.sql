-- Een set loopt vaak over meerdere jaren ("1988-1990"), dus jaar is tekst.
ALTER TABLE "comic" ALTER COLUMN "year" TYPE text USING coalesce("year"::text, '');
ALTER TABLE "comic" ALTER COLUMN "year" SET DEFAULT '';
ALTER TABLE "comic" ALTER COLUMN "year" SET NOT NULL;
