-- Instellingen die een admin op de site zelf kan aanpassen (bv. de AI-prompt).
CREATE TABLE IF NOT EXISTS "app_setting" (
  "key" text PRIMARY KEY,
  "value" text NOT NULL,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
