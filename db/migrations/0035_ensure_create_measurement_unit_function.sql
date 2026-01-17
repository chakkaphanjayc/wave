-- Migration: Ensure create_measurement_unit function exists
-- Description: Recreate the function to handle unit creation
-- Date: 2026-01-12

-- Drop existing function if any
DROP FUNCTION IF EXISTS create_measurement_unit(TEXT, TEXT, TEXT);

-- Create the function with explicit parameter names
CREATE OR REPLACE FUNCTION create_measurement_unit(
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_abbreviation TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_unit_id UUID;
  v_sort_order INT;
BEGIN
  -- Validate input
  IF p_name IS NULL OR TRIM(p_name) = '' THEN
    RAISE EXCEPTION 'Unit name cannot be empty';
  END IF;

  -- Check if unit already exists by name (case-insensitive)
  IF EXISTS (
    SELECT 1 FROM measurement_units 
    WHERE LOWER(name) = LOWER(TRIM(p_name))
  ) THEN
    RAISE EXCEPTION 'Unit with name "%" already exists', p_name;
  END IF;

  -- Check if abbreviation already exists (if provided)
  IF p_abbreviation IS NOT NULL AND TRIM(p_abbreviation) != '' THEN
    IF EXISTS (
      SELECT 1 FROM measurement_units 
      WHERE LOWER(abbreviation) = LOWER(TRIM(p_abbreviation))
    ) THEN
      RAISE EXCEPTION 'Unit with abbreviation "%" already exists', p_abbreviation;
    END IF;
  END IF;

  -- Get next sort_order
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order
  FROM measurement_units;

  -- Insert new unit
  INSERT INTO measurement_units (
    name,
    name_th,
    abbreviation,
    sort_order,
    created_at,
    updated_at
  ) VALUES (
    TRIM(p_name),
    CASE WHEN p_name_th IS NOT NULL AND TRIM(p_name_th) != '' THEN TRIM(p_name_th) ELSE NULL END,
    CASE WHEN p_abbreviation IS NOT NULL AND TRIM(p_abbreviation) != '' THEN TRIM(p_abbreviation) ELSE NULL END,
    v_sort_order,
    NOW(),
    NOW()
  ) RETURNING id INTO v_unit_id;

  RETURN v_unit_id;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION create_measurement_unit(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION create_measurement_unit(TEXT, TEXT, TEXT) TO anon;

COMMENT ON FUNCTION create_measurement_unit IS 'Creates a new measurement unit with validation';
