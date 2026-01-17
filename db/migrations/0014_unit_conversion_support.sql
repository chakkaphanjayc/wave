-- Migration 0014: Add unit conversion support to ingredient matching
-- Date: 2025-12-26
-- Purpose: Fix ingredient matching to support unit conversion (e.g., 5 kg inventory should match 40g requirement)

-- =====================================================
-- Helper Function: Convert quantity between units
-- Returns the converted quantity, or NULL if conversion not possible
-- =====================================================

CREATE OR REPLACE FUNCTION fn_convert_units(
  p_quantity DECIMAL,
  p_from_unit_id UUID,
  p_to_unit_id UUID
)
RETURNS DECIMAL
LANGUAGE plpgsql
AS $$
DECLARE
  v_conversion_factor DECIMAL;
  v_from_unit_type_id UUID;
  v_to_unit_type_id UUID;
BEGIN
  -- If same unit, return as-is
  IF p_from_unit_id = p_to_unit_id THEN
    RETURN p_quantity;
  END IF;
  
  -- Check if both units are of the same type (e.g., both weight or both volume)
  SELECT unit_type_id INTO v_from_unit_type_id
  FROM measurement_units WHERE id = p_from_unit_id;
  
  SELECT unit_type_id INTO v_to_unit_type_id
  FROM measurement_units WHERE id = p_to_unit_id;
  
  -- Units must be of the same type to convert
  IF v_from_unit_type_id IS NULL OR v_to_unit_type_id IS NULL 
     OR v_from_unit_type_id != v_to_unit_type_id THEN
    RETURN NULL;
  END IF;
  
  -- Try direct conversion
  SELECT conversion_factor INTO v_conversion_factor
  FROM unit_conversions
  WHERE from_unit_id = p_from_unit_id AND to_unit_id = p_to_unit_id;
  
  IF v_conversion_factor IS NOT NULL THEN
    RETURN p_quantity * v_conversion_factor;
  END IF;
  
  -- Try reverse conversion
  SELECT 1 / conversion_factor INTO v_conversion_factor
  FROM unit_conversions
  WHERE from_unit_id = p_to_unit_id AND to_unit_id = p_from_unit_id;
  
  IF v_conversion_factor IS NOT NULL THEN
    RETURN p_quantity * v_conversion_factor;
  END IF;
  
  -- Try two-step conversion through base unit
  -- from_unit -> base_unit -> to_unit
  DECLARE
    v_base_unit_id UUID;
    v_to_base_factor DECIMAL;
    v_from_base_factor DECIMAL;
  BEGIN
    -- Find base unit for this type
    SELECT id INTO v_base_unit_id
    FROM measurement_units
    WHERE unit_type_id = v_from_unit_type_id AND is_base_unit = TRUE
    LIMIT 1;
    
    IF v_base_unit_id IS NOT NULL THEN
      -- Get conversion from source to base
      IF p_from_unit_id = v_base_unit_id THEN
        v_to_base_factor := 1;
      ELSE
        SELECT conversion_factor INTO v_to_base_factor
        FROM unit_conversions
        WHERE from_unit_id = p_from_unit_id AND to_unit_id = v_base_unit_id;
        
        IF v_to_base_factor IS NULL THEN
          -- Try reverse
          SELECT 1 / conversion_factor INTO v_to_base_factor
          FROM unit_conversions
          WHERE from_unit_id = v_base_unit_id AND to_unit_id = p_from_unit_id;
        END IF;
      END IF;
      
      -- Get conversion from base to target
      IF p_to_unit_id = v_base_unit_id THEN
        v_from_base_factor := 1;
      ELSE
        SELECT conversion_factor INTO v_from_base_factor
        FROM unit_conversions
        WHERE from_unit_id = v_base_unit_id AND to_unit_id = p_to_unit_id;
        
        IF v_from_base_factor IS NULL THEN
          -- Try reverse
          SELECT 1 / conversion_factor INTO v_from_base_factor
          FROM unit_conversions
          WHERE from_unit_id = p_to_unit_id AND to_unit_id = v_base_unit_id;
        END IF;
      END IF;
      
      -- If we have both conversions, calculate the result
      IF v_to_base_factor IS NOT NULL AND v_from_base_factor IS NOT NULL THEN
        RETURN p_quantity * v_to_base_factor * v_from_base_factor;
      END IF;
    END IF;
  END;
  
  -- No conversion path found
  RETURN NULL;
END;
$$;

-- =====================================================
-- Updated Function: Check product ingredients with unit conversion
-- =====================================================

DROP VIEW IF EXISTS v_store_product_ingredient_status;
DROP FUNCTION IF EXISTS fn_check_product_ingredients_available(UUID, UUID);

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

  -- Count available ingredients with unit conversion support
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
        AND (
          -- Match by master_ingredient_id (preferred)
          (mpi.master_ingredient_id IS NOT NULL 
           AND ii.master_ingredient_id = mpi.master_ingredient_id)
          -- Or match by name (fallback)
          OR (mpi.master_ingredient_id IS NULL 
              AND (
                LOWER(ii.name) = LOWER(mpi.ingredient_name)
                OR LOWER(ii.name_th) = LOWER(COALESCE(mpi.ingredient_name_th, mpi.ingredient_name))
              ))
        )
        -- Check quantity with unit conversion
        AND (
          -- Same unit: direct comparison
          (ii.base_unit_id = mpi.unit_id AND ii.current_quantity >= mpi.quantity_needed)
          -- Different units: try conversion
          OR (
            ii.base_unit_id != COALESCE(mpi.unit_id, ii.base_unit_id)
            AND fn_convert_units(ii.current_quantity, ii.base_unit_id, mpi.unit_id) >= mpi.quantity_needed
          )
          -- Legacy: no unit_id on recipe, use simple comparison
          OR (mpi.unit_id IS NULL AND ii.current_quantity >= mpi.quantity_needed)
        )
    );

  -- All required ingredients must be available
  RETURN v_available_count >= v_required_count;
END;
$$;

-- =====================================================
-- Updated View: Product ingredient status with unit conversion
-- =====================================================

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
    ELSE TRUE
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
          AND (
            -- Match by master_ingredient_id
            (mpi.master_ingredient_id IS NOT NULL 
             AND ii.master_ingredient_id = mpi.master_ingredient_id)
            -- Or match by name
            OR (mpi.master_ingredient_id IS NULL 
                AND (
                  LOWER(ii.name) = LOWER(mpi.ingredient_name)
                  OR LOWER(ii.name_th) = LOWER(COALESCE(mpi.ingredient_name_th, mpi.ingredient_name))
                ))
          )
          -- Check quantity with unit conversion
          AND (
            (ii.base_unit_id = mpi.unit_id AND ii.current_quantity >= mpi.quantity_needed)
            OR (
              ii.base_unit_id != COALESCE(mpi.unit_id, ii.base_unit_id)
              AND fn_convert_units(ii.current_quantity, ii.base_unit_id, mpi.unit_id) >= mpi.quantity_needed
            )
            OR (mpi.unit_id IS NULL AND ii.current_quantity >= mpi.quantity_needed)
          )
      )
  ) AS available_ingredients_count
FROM store_products sp
INNER JOIN master_products mp ON sp.master_product_id = mp.id;

-- =====================================================
-- Seed default unit conversions (if not exist)
-- =====================================================

-- Get unit IDs
DO $$
DECLARE
  v_kg_id UUID;
  v_g_id UUID;
  v_L_id UUID;
  v_ml_id UUID;
BEGIN
  SELECT id INTO v_kg_id FROM measurement_units WHERE code = 'kg';
  SELECT id INTO v_g_id FROM measurement_units WHERE code = 'g';
  SELECT id INTO v_L_id FROM measurement_units WHERE code = 'L';
  SELECT id INTO v_ml_id FROM measurement_units WHERE code = 'mL';
  
  -- Weight conversions: kg <-> g
  IF v_kg_id IS NOT NULL AND v_g_id IS NOT NULL THEN
    INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
    VALUES (v_kg_id, v_g_id, 1000)
    ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;
    
    INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
    VALUES (v_g_id, v_kg_id, 0.001)
    ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;
  END IF;
  
  -- Volume conversions: L <-> mL
  IF v_L_id IS NOT NULL AND v_ml_id IS NOT NULL THEN
    INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
    VALUES (v_L_id, v_ml_id, 1000)
    ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;
    
    INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
    VALUES (v_ml_id, v_L_id, 0.001)
    ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;
  END IF;
END;
$$;

-- Grant permissions
GRANT SELECT ON v_store_product_ingredient_status TO authenticated, anon;
GRANT EXECUTE ON FUNCTION fn_convert_units(DECIMAL, UUID, UUID) TO authenticated, anon;

COMMENT ON FUNCTION fn_convert_units(DECIMAL, UUID, UUID) IS 'Converts quantity between compatible measurement units';
COMMENT ON FUNCTION fn_check_product_ingredients_available(UUID, UUID) IS 'Checks if all required ingredients are available with unit conversion support';
COMMENT ON VIEW v_store_product_ingredient_status IS 'Shows ingredient availability status with unit conversion support';
