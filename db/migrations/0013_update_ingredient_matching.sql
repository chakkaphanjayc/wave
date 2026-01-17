-- Migration 0013: Update ingredient matching to use master_ingredient_id and unit_id
-- Date: 2025-12-26
-- Purpose: Fix ingredient matching to work with new master_ingredient_id references

-- Drop view first (it depends on the function)
DROP VIEW IF EXISTS v_store_product_ingredient_status;

-- Drop old function
DROP FUNCTION IF EXISTS fn_check_product_ingredients_available(UUID, UUID);

-- Create updated function that checks both new (master_ingredient_id) and old (name) matching
CREATE OR REPLACE FUNCTION fn_check_product_ingredients_available(
  p_master_product_id UUID,
  p_store_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_required_count INTEGER;
  v_available_count INTEGER;
BEGIN
  -- Count required ingredients (non-optional)
  SELECT COUNT(*)
  INTO v_required_count
  FROM master_product_ingredients
  WHERE master_product_id = p_master_product_id
    AND is_optional = FALSE;

  -- If no required ingredients, return TRUE
  IF v_required_count = 0 THEN
    RETURN TRUE;
  END IF;

  -- Count available ingredients
  -- Prefer matching by master_ingredient_id, fall back to name matching
  SELECT COUNT(*)
  INTO v_available_count
  FROM master_product_ingredients mpi
  WHERE mpi.master_product_id = p_master_product_id
    AND mpi.is_optional = FALSE
    AND EXISTS (
      SELECT 1
      FROM inventory_items ii
      WHERE ii.store_id = p_store_id
        AND ii.is_ingredient = TRUE
        AND ii.current_quantity >= mpi.quantity_needed
        AND (
          -- New matching: by master_ingredient_id (preferred)
          (mpi.master_ingredient_id IS NOT NULL 
           AND ii.master_ingredient_id = mpi.master_ingredient_id)
          -- Old matching: by name (fallback for legacy data)
          OR (mpi.master_ingredient_id IS NULL 
              AND (
                LOWER(ii.name) = LOWER(mpi.ingredient_name)
                OR LOWER(ii.name_th) = LOWER(COALESCE(mpi.ingredient_name_th, mpi.ingredient_name))
              ))
        )
    );

  -- All required ingredients must be available
  RETURN v_available_count >= v_required_count;
END;
$$;

-- Update the view to use new matching logic
CREATE OR REPLACE VIEW v_store_product_ingredient_status AS
SELECT 
  sp.id AS store_product_id,
  sp.store_id,
  sp.master_product_id,
  mp.name AS product_name,
  mp.name_th AS product_name_th,
  CASE 
    WHEN EXISTS (
      SELECT 1 
      FROM master_product_ingredients 
      WHERE master_product_id = sp.master_product_id
    ) THEN fn_check_product_ingredients_available(sp.master_product_id, sp.store_id)
    ELSE TRUE -- If no ingredients defined, assume available
  END AS has_ingredients,
  (
    SELECT COUNT(*)
    FROM master_product_ingredients
    WHERE master_product_id = sp.master_product_id
      AND is_optional = FALSE
  ) AS required_ingredients_count,
  (
    SELECT COUNT(*)
    FROM master_product_ingredients mpi
    WHERE mpi.master_product_id = sp.master_product_id
      AND mpi.is_optional = FALSE
      AND EXISTS (
        SELECT 1
        FROM inventory_items ii
        WHERE ii.store_id = sp.store_id
          AND ii.is_ingredient = TRUE
          AND ii.current_quantity >= mpi.quantity_needed
          AND (
            -- New matching: by master_ingredient_id (preferred)
            (mpi.master_ingredient_id IS NOT NULL 
             AND ii.master_ingredient_id = mpi.master_ingredient_id)
            -- Old matching: by name (fallback)
            OR (mpi.master_ingredient_id IS NULL 
                AND (
                  LOWER(ii.name) = LOWER(mpi.ingredient_name)
                  OR LOWER(ii.name_th) = LOWER(COALESCE(mpi.ingredient_name_th, mpi.ingredient_name))
                ))
          )
      )
  ) AS available_ingredients_count
FROM store_products sp
INNER JOIN master_products mp ON sp.master_product_id = mp.id;

-- Grant permissions
GRANT SELECT ON v_store_product_ingredient_status TO authenticated, anon;

COMMENT ON FUNCTION fn_check_product_ingredients_available(UUID, UUID) IS 'Checks if all required ingredients for a product are available in store inventory using master_ingredient_id matching';
COMMENT ON VIEW v_store_product_ingredient_status IS 'Shows ingredient availability status for each store product using improved master_ingredient_id matching';
