-- =====================================================
-- Migration: Add warehouse support to storage_locations helper
-- Version: 0049
-- Author: GitHub Copilot (assistant)
-- Date: 2026-01-15
-- Description: Ensure create_storage_location supports warehouse_id and set defaults
-- =====================================================

BEGIN;

-- Ensure warehouse_id column exists (in case 0048 not applied yet)
ALTER TABLE storage_locations ADD COLUMN IF NOT EXISTS warehouse_id UUID REFERENCES stores(id) DEFAULT NULL;

-- Create or replace function scoped by warehouse
CREATE OR REPLACE FUNCTION create_storage_location(
  p_code TEXT,
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_zone TEXT DEFAULT NULL,
  p_shelf TEXT DEFAULT NULL,
  p_row_num INT DEFAULT NULL,
  p_column_num INT DEFAULT NULL,
  p_capacity NUMERIC DEFAULT NULL,
  p_warehouse_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_location_id UUID;
  v_sort_order INT;
  v_wh UUID := p_warehouse_id;
BEGIN
  -- Determine warehouse scope (default to CENTRAL if not provided)
  IF v_wh IS NULL THEN
    SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
  END IF;

  -- Validate inputs
  IF p_code IS NULL OR TRIM(p_code) = '' THEN
    RAISE EXCEPTION 'Location code cannot be empty';
  END IF;
  IF p_name IS NULL OR TRIM(p_name) = '' THEN
    RAISE EXCEPTION 'Location name cannot be empty';
  END IF;

  -- Check uniqueness scoped to warehouse
  IF EXISTS (SELECT 1 FROM storage_locations WHERE LOWER(code) = LOWER(TRIM(p_code)) AND warehouse_id = v_wh) THEN
    RAISE EXCEPTION 'Location code "%" already exists in this warehouse', p_code;
  END IF;
  IF EXISTS (SELECT 1 FROM storage_locations WHERE LOWER(name) = LOWER(TRIM(p_name)) AND warehouse_id = v_wh) THEN
    RAISE EXCEPTION 'Location name "%" already exists in this warehouse', p_name;
  END IF;

  -- Get next sort_order (scoped)
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order FROM storage_locations WHERE warehouse_id = v_wh;

  -- Insert
  INSERT INTO storage_locations (code, name, name_th, zone, shelf, row_num, column_num, capacity, sort_order, warehouse_id)
  VALUES (UPPER(TRIM(p_code)), TRIM(p_name), p_name_th, p_zone, p_shelf, p_row_num, p_column_num, p_capacity, v_sort_order, v_wh)
  RETURNING id INTO v_location_id;

  RETURN v_location_id;
END;
$$;

GRANT EXECUTE ON FUNCTION create_storage_location(TEXT, TEXT, TEXT, TEXT, TEXT, INT, INT, NUMERIC, UUID) TO authenticated;

COMMIT;