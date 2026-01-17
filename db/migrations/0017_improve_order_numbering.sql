-- Migration: Improve Order Numbering System
-- Description: Use timestamp + sequence-based order numbers to prevent duplicates

-- Create daily sequence table for order numbering
CREATE TABLE IF NOT EXISTS order_number_sequences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id),
  date_key DATE NOT NULL,
  next_sequence INT NOT NULL DEFAULT 1,
  UNIQUE(store_id, date_key)
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_order_number_sequences_store_date 
  ON order_number_sequences(store_id, date_key);

-- Add function to generate daily order number with sequence
CREATE OR REPLACE FUNCTION generate_daily_order_number(store_uuid UUID)
RETURNS TEXT AS $$
DECLARE
  today_date DATE;
  seq_number INT;
  new_order_number TEXT;
BEGIN
  -- Get today's date in Bangkok timezone
  today_date := CURRENT_DATE AT TIME ZONE 'Asia/Bangkok';
  
  -- Insert or get the sequence for today
  INSERT INTO order_number_sequences (store_id, date_key, next_sequence)
  VALUES (store_uuid, today_date, 1)
  ON CONFLICT (store_id, date_key) 
  DO UPDATE SET next_sequence = order_number_sequences.next_sequence + 1
  RETURNING next_sequence INTO seq_number;
  
  -- Generate order number: date + sequence (e.g., 2025-12-30-001)
  new_order_number := TO_CHAR(today_date, 'YYYY-MM-DD') || '-' || LPAD(seq_number::TEXT, 3, '0');
  
  RETURN new_order_number;
END;
$$ LANGUAGE plpgsql;

-- Add comment
COMMENT ON FUNCTION generate_daily_order_number IS 'Generates unique order numbers: YYYY-MM-DD-NNN (e.g., 2025-12-30-001)';

-- Create index for faster daily order queries
CREATE INDEX IF NOT EXISTS idx_orders_store_created_date 
  ON orders(store_id, (DATE_TRUNC('day', created_at AT TIME ZONE 'Asia/Bangkok')));
