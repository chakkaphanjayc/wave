///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface AdminStockRequestsService {
  listRequests(): Promise<Record<string, unknown>[]>;
  approveRequest(params: { requestId: string; approvedQuantity: number; adminNotes?: string | null }): Promise<void>;
  rejectRequest(params: { requestId: string; reason: string }): Promise<void>;
  markSent(params: {
    requestId: string;
    quantity: number;
    trackingNumber?: string | null;
    purchaseOrder?: string | null;
    supplierName?: string | null;
    storeId: string;
    productId: string | null;
    message: string;
  }): Promise<void>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminStockRequestsService implements AdminStockRequestsService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listRequests(): Promise<Record<string, unknown>[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stock_requests")
      .select(`*, stores (name, code), master_products (name, name_th, sku), requested_by_profile:profiles!stock_requests_requested_by_fkey (full_name, email)`)
      .order("requested_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async approveRequest(params: { requestId: string; approvedQuantity: number; adminNotes?: string | null }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient.rpc("approve_stock_request", {
      p_request_id: params.requestId,
      p_approved_quantity: params.approvedQuantity,
      p_admin_notes: params.adminNotes ?? null,
    });

    if (error) throw error;
  }

  async rejectRequest(params: { requestId: string; reason: string }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient.rpc("reject_stock_request", {
      p_request_id: params.requestId,
      p_reason: params.reason,
    });

    if (error) throw error;
  }

  async markSent(params: {
    requestId: string;
    quantity: number;
    trackingNumber?: string | null;
    purchaseOrder?: string | null;
    supplierName?: string | null;
    storeId: string;
    productId: string | null;
    message: string;
  }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error: transferError } = await adminClient.rpc("transfer_to_store_from_central", {
      p_stock_request_id: params.requestId,
      p_quantity: params.quantity,
    });

    if (transferError) throw transferError;

    const { error: sentError } = await adminClient.rpc("mark_stock_sent", {
      p_request_id: params.requestId,
      p_tracking_number: params.trackingNumber ?? null,
      p_purchase_order: params.purchaseOrder ?? null,
      p_supplier_name: params.supplierName ?? null,
    });

    if (sentError) throw sentError;

    const { error: notifyError } = await adminClient
      .from("store_notifications")
      .insert({
        store_id: params.storeId,
        notification_type: "stock_delivery",
        title: "Stock is on the way",
        message: params.message,
        related_product_id: params.productId,
        is_read: false,
      });

    if (notifyError) throw notifyError;
  }
}

export const adminStockRequestsService: AdminStockRequestsService = new SupabaseAdminStockRequestsService();
