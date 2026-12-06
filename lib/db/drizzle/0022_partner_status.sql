-- Status of a partner offer (active, pending, expired). PUT /partners/:id/status
-- wrote this column, which did not exist: every status change answered 500
-- (reported 9 November, reproduced 6 December 2026).
-- Additive, with a default: existing partners become « active », nothing is removed.
-- Reversal: ALTER TABLE "partners" DROP COLUMN IF EXISTS "status";
ALTER TABLE "partners" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;
