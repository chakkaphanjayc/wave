-- Migration for enhanced order tracking
-- Add new columns to orders table to store payment and timing information

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50),
ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS preparing_started_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS ready_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

-- Create function to calculate order duration
CREATE OR REPLACE FUNCTION calculate_order_duration(order_id UUID)
RETURNS TABLE (
  total_minutes INT,
  pending_minutes INT,
  preparing_minutes INT,
  quality_check_minutes INT
) AS $$
DECLARE
  order_rec RECORD;
BEGIN
  SELECT * INTO order_rec FROM orders WHERE id = order_id;
  
  RETURN QUERY
  SELECT
    EXTRACT(EPOCH FROM (order_rec.completed_at - order_rec.paid_at))::INT / 60 as total_minutes,
    EXTRACT(EPOCH FROM (order_rec.confirmed_at - order_rec.paid_at))::INT / 60 as pending_minutes,
    EXTRACT(EPOCH FROM (order_rec.ready_at - order_rec.preparing_started_at))::INT / 60 as preparing_minutes,
    EXTRACT(EPOCH FROM (order_rec.completed_at - order_rec.ready_at))::INT / 60 as quality_check_minutes;
END;
$$ LANGUAGE plpgsql;

-- Update RLS policies for new columns
DROP POLICY IF EXISTS "Users can view their store orders" ON orders;
CREATE POLICY "Users can view their store orders"
ON orders FOR SELECT
USING (
  store_id IN (
    SELECT store_id FROM profiles WHERE id = auth.uid()
  )
  OR auth.uid() = (SELECT id FROM auth.users WHERE role = 'superadmin')
);

DROP POLICY IF EXISTS "Staff can update order status" ON orders;
CREATE POLICY "Staff can update order status"
ON orders FOR UPDATE
USING (
  store_id IN (
    SELECT store_id FROM profiles WHERE id = auth.uid()
  )
)
WITH CHECK (
  store_id IN (
    SELECT store_id FROM profiles WHERE id = auth.uid()
  )
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_orders_store_paid_at ON orders(store_id, paid_at DESC);
