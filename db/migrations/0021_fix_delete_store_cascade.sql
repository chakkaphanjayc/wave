-- Migration: Fix Store Deletion Cascades
-- Description: Update foreign keys to allow deleting a store without constraint violations.
-- Tables updated: orders, order_sequences, order_number_sequences (CASCADE), profiles, audit_logs (SET NULL)

-- 1. Orders (Cascade delete)
ALTER TABLE "orders"
  DROP CONSTRAINT IF EXISTS "orders_store_id_fkey";

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_store_id_fkey"
  FOREIGN KEY ("store_id")
  REFERENCES "stores"("id")
  ON DELETE CASCADE;

-- 2. Order Number Sequences (Cascade delete - from 0017)
ALTER TABLE "order_number_sequences"
  DROP CONSTRAINT IF EXISTS "order_number_sequences_store_id_fkey";

ALTER TABLE "order_number_sequences"
  ADD CONSTRAINT "order_number_sequences_store_id_fkey"
  FOREIGN KEY ("store_id")
  REFERENCES "stores"("id")
  ON DELETE CASCADE;

-- 3. Order Sequences (Cascade delete - from 0001, if exists)
-- Using DO block to handle conditional existence if needed, but direct ALTER is fine if table exists per schema
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'order_sequences') THEN
        ALTER TABLE "order_sequences"
          DROP CONSTRAINT IF EXISTS "order_sequences_store_id_fkey";

        ALTER TABLE "order_sequences"
          ADD CONSTRAINT "order_sequences_store_id_fkey"
          FOREIGN KEY ("store_id")
          REFERENCES "stores"("id")
          ON DELETE CASCADE;
    END IF;
END $$;

-- 4. Profiles (Set NULL - don't delete staff user just because store is deleted)
ALTER TABLE "profiles"
  DROP CONSTRAINT IF EXISTS "profiles_store_id_fkey";

ALTER TABLE "profiles"
  ADD CONSTRAINT "profiles_store_id_fkey"
  FOREIGN KEY ("store_id")
  REFERENCES "stores"("id")
  ON DELETE SET NULL;

-- 5. Audit Logs (Set NULL - preserve history)
ALTER TABLE "audit_logs"
  DROP CONSTRAINT IF EXISTS "audit_logs_store_id_fkey";

ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_store_id_fkey"
  FOREIGN KEY ("store_id")
  REFERENCES "stores"("id")
  ON DELETE SET NULL;
