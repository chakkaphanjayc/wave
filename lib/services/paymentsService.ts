///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface PaymentRecord {
  id: string;
  payment_no: string;
  supplier_id: string | null;
  payment_date: string;
  amount: number;
  method: string;
  reference: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PaymentsService {
  listPayments(params?: {
    from?: string | null;
    to?: string | null;
    supplierId?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<PaymentRecord[]>;
  getPaymentById(paymentId: string): Promise<PaymentRecord | null>;
  createPayment(payload: Partial<PaymentRecord>): Promise<PaymentRecord>;
  updatePayment(paymentId: string, payload: Partial<PaymentRecord>): Promise<PaymentRecord>;
  recordPaymentWithAllocations(params: {
    supplierId: string;
    paymentDate: string;
    amount: number;
    method: string;
    reference?: string | null;
    allocations: Array<{ invoice_id: string; amount: number }>;
  }): Promise<PaymentRecord>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabasePaymentsService implements PaymentsService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listPayments(params?: {
    from?: string | null;
    to?: string | null;
    supplierId?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<PaymentRecord[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("payments")
      .select("id, payment_no, supplier_id, payment_date, amount, method, reference, created_by, created_at")
      .order("payment_date", { ascending: false });

    if (params?.from) {
      query = query.gte("payment_date", params.from);
    }

    if (params?.to) {
      query = query.lte("payment_date", params.to);
    }

    if (params?.supplierId) {
      query = query.eq("supplier_id", params.supplierId);
    }

    if (params?.limit !== null && params?.limit !== undefined) {
      query = query.limit(params.limit);
    }

    if (params?.offset !== null && params?.offset !== undefined) {
      query = query.range(params.offset, params.offset + (params.limit ?? 50) - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as PaymentRecord[]) || [];
  }

  async getPaymentById(paymentId: string): Promise<PaymentRecord | null> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("payments")
      .select("id, payment_no, supplier_id, payment_date, amount, method, reference, created_by, created_at")
      .eq("id", paymentId)
      .maybeSingle();

    if (error) throw error;
    return (data as PaymentRecord) || null;
  }

  async createPayment(payload: Partial<PaymentRecord>): Promise<PaymentRecord> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("payments")
      .insert(payload)
      .select("id, payment_no, supplier_id, payment_date, amount, method, reference, created_by, created_at")
      .single();

    if (error) throw error;
    return data as PaymentRecord;
  }

  async updatePayment(paymentId: string, payload: Partial<PaymentRecord>): Promise<PaymentRecord> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("payments")
      .update(payload)
      .eq("id", paymentId)
      .select("id, payment_no, supplier_id, payment_date, amount, method, reference, created_by, created_at")
      .single();

    if (error) throw error;
    return data as PaymentRecord;
  }

  async recordPaymentWithAllocations(params: {
    supplierId: string;
    paymentDate: string;
    amount: number;
    method: string;
    reference?: string | null;
    allocations: Array<{ invoice_id: string; amount: number }>;
  }): Promise<PaymentRecord> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient.rpc("rpc_record_payment_with_journal", {
      p_supplier_id: params.supplierId,
      p_payment_date: params.paymentDate,
      p_amount: params.amount,
      p_method: params.method,
      p_reference: params.reference ?? null,
      p_allocations: params.allocations,
    });

    if (error) throw error;
    const paymentId = data && data[0] ? data[0].payment_id : null;
    if (!paymentId) throw new Error("Payment recording failed");
    const payment = await this.getPaymentById(paymentId);
    if (!payment) throw new Error("Payment not found after recording");
    return payment;
  }
}

export const paymentsService: PaymentsService = new SupabasePaymentsService();
