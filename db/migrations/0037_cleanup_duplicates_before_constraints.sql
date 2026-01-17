-- Migration: Clean up duplicate SKUs and Barcodes before adding unique constraints
-- Description: Rename duplicate SKUs/Barcodes to make them unique, then apply constraints
-- Date: 2026-01-12

BEGIN;

-- =====================================================
-- 1. CLEAN UP DUPLICATE SKUs
-- =====================================================

-- Find and update duplicate SKUs to make them unique
-- For each duplicate, append a suffix _1, _2, etc.
WITH ranked_skus AS (
  SELECT id, 
         item_sku,
         ROW_NUMBER() OVER (PARTITION BY item_sku ORDER BY created_at) as rn
  FROM central_stock 
  WHERE item_sku IS NOT NULL
),
duplicates AS (
  SELECT id, item_sku, rn
  FROM ranked_skus
  WHERE item_sku IN (
    SELECT item_sku 
    FROM ranked_skus 
    GROUP BY item_sku 
    HAVING COUNT(*) > 1
  )
  AND rn > 1
)
UPDATE central_stock
SET item_sku = d.item_sku || '_' || d.rn
FROM duplicates d
WHERE central_stock.id = d.id;

-- =====================================================
-- 2. CLEAN UP DUPLICATE BARCODES
-- =====================================================

WITH ranked_barcodes AS (
  SELECT id, 
         barcode,
         ROW_NUMBER() OVER (PARTITION BY barcode ORDER BY created_at) as rn
  FROM central_stock 
  WHERE barcode IS NOT NULL
),
duplicates AS (
  SELECT id, barcode, rn
  FROM ranked_barcodes
  WHERE barcode IN (
    SELECT barcode 
    FROM ranked_barcodes 
    GROUP BY barcode 
    HAVING COUNT(*) > 1
  )
  AND rn > 1
)
UPDATE central_stock
SET barcode = d.barcode || '_' || d.rn
FROM duplicates d
WHERE central_stock.id = d.id;

-- =====================================================
-- 3. NOW ADD THE UNIQUE CONSTRAINTS
-- =====================================================

-- Add unique constraint on SKU
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'central_stock' AND constraint_name = 'uq_central_stock_sku'
  ) THEN
    ALTER TABLE central_stock ADD CONSTRAINT uq_central_stock_sku UNIQUE (item_sku);
    RAISE NOTICE 'Added UNIQUE constraint on central_stock.item_sku';
  ELSE
    RAISE NOTICE 'UNIQUE constraint on central_stock.item_sku already exists';
  END IF;
END $$;

-- Add unique constraint on barcode
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'central_stock' AND constraint_name = 'uq_central_stock_barcode'
  ) THEN
    ALTER TABLE central_stock ADD CONSTRAINT uq_central_stock_barcode UNIQUE (barcode);
    RAISE NOTICE 'Added UNIQUE constraint on central_stock.barcode';
  ELSE
    RAISE NOTICE 'UNIQUE constraint on central_stock.barcode already exists';
  END IF;
END $$;

-- =====================================================
-- 4. VERIFY RESULTS
-- =====================================================

-- Show any remaining duplicates (should be none)
SELECT 'SKU Duplicates:' as check_type;
SELECT item_sku, COUNT(*) as count
FROM central_stock 
WHERE item_sku IS NOT NULL
GROUP BY item_sku 
HAVING COUNT(*) > 1;

SELECT 'Barcode Duplicates:' as check_type;
SELECT barcode, COUNT(*) as count
FROM central_stock 
WHERE barcode IS NOT NULL
GROUP BY barcode 
HAVING COUNT(*) > 1;

COMMIT;
