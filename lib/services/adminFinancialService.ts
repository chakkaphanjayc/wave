///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";
import type { GRNSummary } from "@/types/inventory";

export interface FinancialCounts {
  invoicesCount: number;
  paymentsCount: number;
  grnCount: number;
}

export interface AdminFinancialService {
  listCounts(): Promise<FinancialCounts>;
  listSuppliers(): Promise<Array<{ id: string; name: string }>>;
  listGrnSummary(params?: { from?: string | null; to?: string | null; supplierId?: string | null }): Promise<GRNSummary[]>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminFinancialService implements AdminFinancialService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listCounts(): Promise<FinancialCounts> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [invRes, payRes, grnRes] = await Promise.all([
      adminClient.from("supplier_invoices").select("id", { count: "exact", head: true }),
      adminClient.from("payments").select("id", { count: "exact", head: true }),
      adminClient.from("v_grn_summary").select("id", { count: "exact", head: true }).eq("status", "POSTED"),
    ]);

    if (invRes.error) throw invRes.error;
    if (payRes.error) throw payRes.error;
    if (grnRes.error) throw grnRes.error;

    return {
      invoicesCount: invRes.count || 0,
      paymentsCount: payRes.count || 0,
      grnCount: grnRes.count || 0,
    };
  }

  async listSuppliers(): Promise<Array<{ id: string; name: string }>> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("suppliers")
      .select("id, name")
      .order("name");

    if (error) throw error;
    return (data as Array<{ id: string; name: string }>) || [];
  }

  async listGrnSummary(params?: { from?: string | null; to?: string | null; supplierId?: string | null }): Promise<GRNSummary[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("v_grn_summary")
      .select("*")
      .eq("status", "POSTED")
      .order("received_at", { ascending: false });

    if (params?.from) {
      query = query.gte("received_at", params.from);
    }

    if (params?.to) {
      query = query.lte("received_at", params.to);
    }

    if (params?.supplierId) {
      const { data: supplier } = await adminClient
        .from("suppliers")
        .select("name")
        .eq("id", params.supplierId)
        .single();

      if (supplier?.name) {
        query = query.eq("supplier_name", supplier.name);
      }
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as GRNSummary[]) || [];
  }
}

export const adminFinancialService: AdminFinancialService = new SupabaseAdminFinancialService();
