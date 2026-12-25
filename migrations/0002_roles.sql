-- Elke gebruiker heeft een rol. Nieuwe accounts zijn altijd 'customer'.
-- 'admin' wordt alleen met de hand in de database toegekend, nooit via de site.
ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'customer'
  CONSTRAINT "user_role_check" CHECK ("role" IN ('customer', 'admin'));
