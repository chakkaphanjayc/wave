-- Migration: Fix RLS Policy for Order Number Sequences
-- Description: Allow anonymous users (kiosk) to generate order numbers

-- Enable RLS on order_number_sequences if not already enabled
ALTER TABLE order_number_sequences ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow anonymous to generate order numbers" ON order_number_sequences;

-- Allow anonymous users to insert/update order number sequences
CREATE POLICY "Allow anonymous to generate order numbers"
ON order_number_sequences
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- Also allow authenticated users (for shop/admin)
DROP POLICY IF EXISTS "Allow authenticated to generate order numbers" ON order_number_sequences;

CREATE POLICY "Allow authenticated to generate order numbers"
ON order_number_sequences
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Add comment
COMMENT ON TABLE order_number_sequences IS 'Stores daily order number sequences per store. RLS allows public access for order generation.';
