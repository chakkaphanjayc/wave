///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-15
///-----------------------------------------------------------------

import { createBrowserClient } from '@supabase/ssr';
import { SupplierInvoice, SupplierInvoiceLine, Payment, PaymentAllocation } from '@/types/financial';

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function listInvoices({ from, to, supplier }: { from?: string; to?: string; supplier?: string }) {
  let q: any = supabase.from('supplier_invoices').select('*').order('invoice_date', { ascending: false });
  if (from) q = q.gte('invoice_date', from);
  if (to) q = q.lte('invoice_date', to);
  if (supplier) q = q.eq('supplier_id', supplier);
  const { data, error } = await q;
  if (error) throw error;
  return data as SupplierInvoice[];
}

export async function getInvoice(id: string) {
  const { data, error } = await supabase.from('supplier_invoices').select('*').eq('id', id).single();
  if (error) throw error;
  return data as SupplierInvoice;
}

export async function createInvoice(payload: Partial<SupplierInvoice>) {
  const { data, error } = await supabase.from('supplier_invoices').insert([payload]).select().single();
  if (error) throw error;
  return data as SupplierInvoice;
}

export async function createInvoiceFromGRNs({ supplier_id, grn_ids, due_date }: { supplier_id: string; grn_ids: string[]; due_date?: string | null }) {
  const { data, error } = await supabase.rpc('rpc_create_invoice_from_grns', {
    p_supplier_id: supplier_id,
    p_grn_ids: grn_ids,
    p_due_date: due_date || null,
  });

  if (error) throw error;
  // rpc returns table with invoice_id
  const invoiceId = data && data[0] ? data[0].invoice_id : null;
  if (!invoiceId) throw new Error('Invoice creation failed');
  // fetch invoice
  return getInvoice(invoiceId);
}
export async function updateInvoice(id: string, payload: Partial<SupplierInvoice>) {
  const { data, error } = await supabase.from('supplier_invoices').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data as SupplierInvoice;
}

export async function listInvoiceLines(invoiceId: string) {
  const { data, error } = await supabase.from('supplier_invoice_lines').select('*').eq('invoice_id', invoiceId);
  if (error) throw error;
  return data as SupplierInvoiceLine[];
}

export async function addInvoiceLines(lines: Partial<SupplierInvoiceLine>[]) {
  const { data, error } = await supabase.from('supplier_invoice_lines').insert(lines).select();
  if (error) throw error;
  return data as SupplierInvoiceLine[];
}

export async function createPayment(payload: Partial<Payment>) {
  const { data, error } = await supabase.from('payments').insert([payload]).select().single();
  if (error) throw error;
  return data as Payment;
}

export async function allocatePayment(payload: Partial<PaymentAllocation>) {
  const { data, error } = await supabase.from('payment_allocations').insert([payload]).select().single();
  if (error) throw error;
  return data as PaymentAllocation;
}

export async function recordPaymentAndAllocate({ supplier_id, payment_date, amount, method, reference, allocations }:{ supplier_id: string; payment_date: string; amount: number; method: string; reference?: string; allocations: Array<{ invoice_id: string; amount: number }> }) {
  // Use the combined RPC which also posts journal entries
  const { data, error } = await supabase.rpc('rpc_record_payment_with_journal', {
    p_supplier_id: supplier_id,
    p_payment_date: payment_date,
    p_amount: amount,
    p_method: method,
    p_reference: reference || null,
    p_allocations: allocations,
  });
  if (error) throw error;
  const paymentId = data && data[0] ? data[0].payment_id : null;
  if (!paymentId) throw new Error('Payment recording failed');
  return getPayment(paymentId);
}

export async function listPayments({ from, to, supplier }: { from?: string; to?: string; supplier?: string }) {
  let q: any = supabase.from('payments').select('*').order('payment_date', { ascending: false });
  if (from) q = q.gte('payment_date', from);
  if (to) q = q.lte('payment_date', to);
  if (supplier) q = q.eq('supplier_id', supplier);
  const { data, error } = await q;
  if (error) throw error;
  return data as Payment[];
}

export async function getPayment(id: string) {
  const { data, error } = await supabase.from('payments').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Payment;
}

export async function listPaymentAllocations(paymentId: string) {
  const { data, error } = await supabase.from('payment_allocations').select('*').eq('payment_id', paymentId);
  if (error) throw error;
  return data as PaymentAllocation[];
}

export async function getInventoryValuationByType() {
  // Returns { central: number, shops: number }
  const { data, error } = await supabase
    .from('v_inventory_valuation')
    .select('warehouse_id,total_value,warehouse_name')
  if (error) throw error;
  const rows = data || [];
  // Need to fetch warehouse types
  const { data: stores, error: err2 } = await supabase.from('stores').select('id,warehouse_type');
  if (err2) throw err2;
  const storeMap: Record<string,string> = {};
  (stores || []).forEach((s:any)=> storeMap[s.id]=s.warehouse_type);
  let central = 0;
  let shops = 0;
  rows.forEach((r:any)=>{
    const t = storeMap[r.warehouse_id];
    if (t === 'CENTRAL') central += Number(r.total_value || 0);
    else shops += Number(r.total_value || 0);
  });
  return { central, shops };
}

export async function getRevenueSummary({ from, to }: { from?: string; to?: string }) {
  let q: any = supabase.from('sales_orders').select('sum(total_amount)::numeric as total, count(id) as count');
  if (from) q = q.gte('posted_at', from);
  if (to) q = q.lte('posted_at', to);
  q = q.eq('status','POSTED');
  const { data, error } = await q;
  if (error) throw error;
  const row = (data && data[0]) || { total: 0, count: 0 };
  return { total: Number(row.total || 0), count: Number(row.count || 0) };
}
