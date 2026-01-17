-- Migration: Add order cancellation tracking fields
-- Author: JayC
-- Date: 2025-12-30

-- Add cancellation tracking columns to orders table if they don't exist
DO $$ 
BEGIN
  -- Add cancelled_at timestamp
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'cancelled_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN cancelled_at TIMESTAMPTZ;
  END IF;

  -- Add cancellation_reason text
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'cancellation_reason'
  ) THEN
    ALTER TABLE orders ADD COLUMN cancellation_reason TEXT;
  END IF;

  -- Add refund_amount decimal
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'refund_amount'
  ) THEN
    ALTER TABLE orders ADD COLUMN refund_amount DECIMAL(10, 2);
  END IF;

  -- Add refund_method text
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'refund_method'
  ) THEN
    ALTER TABLE orders ADD COLUMN refund_method TEXT;
  END IF;
END $$;

-- Add comment
COMMENT ON COLUMN orders.cancelled_at IS 'Timestamp when order was cancelled';
COMMENT ON COLUMN orders.cancellation_reason IS 'Reason for order cancellation (customer_request, out_of_stock, payment_issue, duplicate, other)';
COMMENT ON COLUMN orders.refund_amount IS 'Amount refunded to customer';
COMMENT ON COLUMN orders.refund_method IS 'Method of refund (cash, card, coupon)';
