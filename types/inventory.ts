///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

// =====================================================
// ENUMS
// =====================================================

export type DocType =
  | 'OPENING'
  | 'GRN'
  | 'PURCHASE_RETURN'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'SALE'
  | 'ADJUSTMENT'
  | 'DAMAGE'
  | 'EXPIRED'
  | 'SAMPLE';

export type GRNStatus = 'DRAFT' | 'POSTED' | 'CANCELLED';
export type TransferStatus = 'DRAFT' | 'SHIPPED' | 'RECEIVED' | 'CANCELLED';
export type SalesOrderStatus = 'DRAFT' | 'POSTED' | 'CANCELLED';

export type PaymentTerms = 'NET30' | 'NET60' | 'NET90' | 'COD' | 'PREPAID';
export type WarehouseType = 'CENTRAL' | 'BRANCH';
export type AccessRole = 'VIEWER' | 'OPERATOR' | 'MANAGER' | 'ADMIN';

export type CostType = 
  | 'SHIPPING'
  | 'HANDLING'
  | 'IMPORT_DUTY'
  | 'INSURANCE'
  | 'OTHER';

export type AllocationMethod = 'BY_VALUE' | 'BY_QTY';
export type FreeQtyCostPolicy = 'INCLUDE_IN_QTY' | 'EXCLUDE_FROM_COST_BASIS';
export type SalesChannel = 'POS' | 'ONLINE' | 'DELIVERY' | 'WHOLESALE';

// =====================================================
// MASTER DATA
// =====================================================

export interface Supplier {
  id: string;
  code: string;
  name: string;
  name_th?: string | null;
  tax_id?: string | null;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  payment_terms?: PaymentTerms | null;
  credit_limit?: number | null;
  is_active: boolean;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserWarehouseAccess {
  id: string;
  user_id: string;
  warehouse_id: string;
  access_role: AccessRole;
  created_at: string;
  updated_at: string;
}

// =====================================================
// LEDGER & BALANCE
// =====================================================

export interface StockLedger {
  id: string;
  doc_type: DocType;
  doc_id: string;
  doc_no: string;
  warehouse_id: string;
  product_id?: string | null;
  ingredient_id?: string | null;
  qty_in: number;
  qty_out: number;
  unit_cost: number;
  total_cost: number;
  notes?: string | null;
  created_by: string;
  created_at: string;
}

export interface InventoryBalance {
  id: string;
  warehouse_id: string;
  product_id?: string | null;
  ingredient_id?: string | null;
  qty_on_hand: number;
  avg_cost: number;
  last_movement_at?: string | null;
  updated_at: string;
}

// =====================================================
// PURCHASE DOCUMENTS
// =====================================================

export interface PurchaseGRN {
  id: string;
  grn_no: string;
  supplier_id: string;
  warehouse_id: string;
  status: GRNStatus;
  received_at: string;
  created_by: string;
  posted_at?: string | null;
  posted_by?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: string | null;
  cancel_reason?: string | null;
  price_includes_vat: boolean;
  vat_rate: number;
  free_qty_cost_policy: FreeQtyCostPolicy;
  subtotal: number;
  discount_total: number;
  vat_total: number;
  additional_cost_total: number;
  grand_total: number;
  supplier_invoice_no?: string | null;
  purchase_order_no?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PurchaseGRNLine {
  id: string;
  grn_id: string;
  line_no: number;
  product_id?: string | null;
  ingredient_id?: string | null;
  qty_received: number;
  free_qty: number;
  unit_price: number;
  line_discount_amount: number;
  batch_no?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
}

export interface PurchaseGRNAdditionalCost {
  id: string;
  grn_id: string;
  cost_type: CostType;
  description?: string | null;
  amount: number;
  allocation_method: AllocationMethod;
}

// =====================================================
// TRANSFER DOCUMENTS
// =====================================================

export interface StockTransfer {
  id: string;
  transfer_no: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  status: TransferStatus;
  stock_request_id?: string | null;
  created_by: string;
  shipped_at?: string | null;
  shipped_by?: string | null;
  received_at?: string | null;
  received_by?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StockTransferLine {
  id: string;
  transfer_id: string;
  line_no: number;
  product_id?: string | null;
  ingredient_id?: string | null;
  qty: number;
  unit_cost: number;
  notes?: string | null;
}

// =====================================================
// SALES DOCUMENTS
// =====================================================

export interface SalesOrder {
  id: string;
  order_no: string;
  warehouse_id: string;
  status: SalesOrderStatus;
  sold_at: string;
  channel: SalesChannel;
  customer_name?: string | null;
  subtotal: number;
  discount_total: number;
  vat_total: number;
  grand_total: number;
  created_by: string;
  posted_at?: string | null;
  posted_by?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalesOrderLine {
  id: string;
  order_id: string;
  line_no: number;
  product_id: string;
  qty: number;
  unit_price: number;
  discount_amount: number;
  unit_cost_at_sale: number;
  total_cost: number;
  notes?: string | null;
}

// =====================================================
// VIEW TYPES (for reporting)
// =====================================================

export interface InventoryValuation {
  warehouse_id: string;
  warehouse_name: string;
  product_id?: string | null;
  ingredient_id?: string | null;
  item_name: string;
  item_name_th?: string | null;
  item_code: string;
  qty_on_hand: number;
  avg_cost: number;
  total_value: number;
  last_movement_at?: string | null;
  updated_at: string;
}

export interface COGSByPeriod {
  period: string;
  warehouse_id: string;
  warehouse_name: string;
  product_id: string;
  product_name: string;
  product_name_th?: string | null;
  sku: string;
  qty_sold: number;
  total_cogs: number;
  avg_unit_cost: number;
}

export interface GrossProfitByPeriod {
  period: string;
  warehouse_id: string;
  warehouse_name: string;
  total_revenue: number;
  total_cogs: number;
  gross_profit: number;
  gross_margin_pct: number;
}

export interface StockLedgerDetail {
  id: string;
  doc_type: DocType;
  doc_no: string;
  transaction_date: string;
  warehouse_id: string;
  warehouse_name: string;
  product_id?: string | null;
  ingredient_id?: string | null;
  item_name: string;
  item_code: string;
  qty_in: number;
  qty_out: number;
  unit_cost: number;
  total_cost: number;
  notes?: string | null;
  created_by_email: string;
}

export interface LowStockAlert {
  warehouse_id: string;
  warehouse_name: string;
  product_id: string;
  product_name: string;
  sku: string;
  qty_on_hand: number;
  minimum_quantity: number;
  reorder_point: number;
  qty_below_reorder: number;
  avg_cost: number;
  stock_value: number;
}

export interface TransferInTransit {
  id: string;
  transfer_no: string;
  from_warehouse_id: string;
  from_warehouse_name: string;
  to_warehouse_id: string;
  to_warehouse_name: string;
  status: TransferStatus;
  shipped_at: string;
  shipped_by: string;
  shipped_by_email: string;
  line_count: number;
  total_value: number;
  notes?: string | null;
}

export interface GRNSummary {
  id: string;
  grn_no: string;
  status: GRNStatus;
  received_at: string;
  posted_at?: string | null;
  supplier_name: string;
  warehouse_id: string;
  warehouse_name: string;
  subtotal: number;
  discount_total: number;
  vat_total: number;
  additional_cost_total: number;
  grand_total: number;
  line_count: number;
  created_by: string;
  created_by_email: string;
}

// =====================================================
// RPC RETURN TYPES
// =====================================================

export interface PostGRNResult {
  success: boolean;
  message: string;
  grn_id: string;
  grn_no: string;
  lines_posted: number;
  total_additional_cost: number;
  posted_at: string;
  posted_by: string;
}

export interface CancelGRNResult {
  success: boolean;
  message: string;
  grn_id: string;
  grn_no: string;
  lines_reversed: number;
  cancelled_at: string;
  cancelled_by: string;
  reason: string;
}

export interface ShipTransferResult {
  success: boolean;
  message: string;
  transfer_id: string;
  transfer_no: string;
  lines_shipped: number;
  shipped_at: string;
}

export interface ReceiveTransferResult {
  success: boolean;
  message: string;
  transfer_id: string;
  transfer_no: string;
  lines_received: number;
  received_at: string;
}

export interface PostSaleResult {
  success: boolean;
  message: string;
  order_id: string;
  order_no: string;
  lines_posted: number;
  posted_at: string;
}

// =====================================================
// REQUEST TYPES (for forms)
// =====================================================

export interface CreateGRNRequest {
  supplier_id: string;
  warehouse_id: string;
  received_at: string;
  price_includes_vat: boolean;
  vat_rate?: number;
  free_qty_cost_policy: FreeQtyCostPolicy;
  supplier_invoice_no?: string;
  purchase_order_no?: string;
  notes?: string;
  lines: CreateGRNLineRequest[];
  additional_costs?: CreateGRNAdditionalCostRequest[];
}

export interface CreateGRNLineRequest {
  product_id?: string;
  ingredient_id?: string;
  qty_received: number;
  free_qty: number;
  unit_price: number;
  line_discount_amount: number;
  batch_no?: string;
  expiry_date?: string;
  notes?: string;
}

export interface CreateGRNAdditionalCostRequest {
  cost_type: CostType;
  description?: string;
  amount: number;
  allocation_method: AllocationMethod;
}

export interface CreateTransferRequest {
  from_warehouse_id: string;
  to_warehouse_id: string;
  stock_request_id?: string;
  notes?: string;
  lines: CreateTransferLineRequest[];
}

export interface CreateTransferLineRequest {
  product_id?: string;
  ingredient_id?: string;
  qty: number;
  notes?: string;
}

export interface CreateSalesOrderRequest {
  warehouse_id: string;
  sold_at: string;
  channel: SalesChannel;
  customer_name?: string;
  notes?: string;
  lines: CreateSalesOrderLineRequest[];
}

export interface CreateSalesOrderLineRequest {
  product_id: string;
  qty: number;
  unit_price: number;
  discount_amount: number;
  notes?: string;
}
