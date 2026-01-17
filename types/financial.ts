///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-15
///-----------------------------------------------------------------

export type InvoiceStatus = 'OPEN' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';

export interface SupplierInvoice {
  id: string;
  invoice_no: string;
  supplier_id: string;
  grn_ids: string[];
  status: InvoiceStatus;
  due_date?: string | null;
  invoice_date: string;
  total_amount: number;
  tax_amount: number;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface SupplierInvoiceLine {
  id: string;
  invoice_id: string;
  product_id?: string | null;
  description?: string | null;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface Payment {
  id: string;
  payment_no: string;
  supplier_id?: string;
  payment_date: string;
  amount: number;
  method: string;
  reference?: string | null;
  created_by?: string;
  created_at: string;
}

export interface PaymentAllocation {
  id: string;
  payment_id: string;
  invoice_id: string;
  amount: number;
}
