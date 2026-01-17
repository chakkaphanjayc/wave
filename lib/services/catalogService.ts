///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface CatalogProduct {
  id: string;
  name: string;
  name_th: string | null;
  sku: string | null;
  is_active: boolean | null;
  sort_order: number | null;
}

export interface CatalogService {
  listProducts(params?: {
    search?: string | null;
    isActive?: boolean | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<CatalogProduct[]>;
  countProducts(params?: { isActive?: boolean | null }): Promise<number>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseCatalogService implements CatalogService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listProducts(params?: {
    search?: string | null;
    isActive?: boolean | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<CatalogProduct[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("master_products")
      .select("id, name, name_th, sku, is_active, sort_order")
      .order("sort_order", { ascending: true });

    if (params?.isActive !== null && params?.isActive !== undefined) {
      query = query.eq("is_active", params.isActive);
    }

    if (params?.search) {
      const term = `%${params.search}%`;
      query = query.or(`name.ilike.${term},name_th.ilike.${term},sku.ilike.${term}`);
    }

    if (params?.limit !== null && params?.limit !== undefined) {
      query = query.limit(params.limit);
    }

    if (params?.offset !== null && params?.offset !== undefined) {
      query = query.range(params.offset, params.offset + (params.limit ?? 50) - 1);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  }

  async countProducts(params?: { isActive?: boolean | null }): Promise<number> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("master_products")
      .select("id", { count: "exact", head: true });

    if (params?.isActive !== null && params?.isActive !== undefined) {
      query = query.eq("is_active", params.isActive);
    }

    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  }
}

export const catalogService: CatalogService = new SupabaseCatalogService();
