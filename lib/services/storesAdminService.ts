///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface StoreAdminInfo {
  id: string;
  name: string;
  code: string | null;
  address: string | null;
  phone: string | null;
  is_active: boolean | null;
  created_at: string;
}

export interface StoresAdminService {
  listStores(params?: { isActive?: boolean | null }): Promise<StoreAdminInfo[]>;
  countStores(params?: { isActive?: boolean | null }): Promise<number>;
  createStore(payload: {
    name: string;
    code: string;
    address?: string | null;
    phone?: string | null;
    is_active?: boolean | null;
  }): Promise<StoreAdminInfo>;
  updateStore(storeId: string, payload: {
    name?: string;
    code?: string;
    address?: string | null;
    phone?: string | null;
    is_active?: boolean | null;
  }): Promise<StoreAdminInfo>;
  deleteStore(storeId: string): Promise<void>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseStoresAdminService implements StoresAdminService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listStores(params?: { isActive?: boolean | null }): Promise<StoreAdminInfo[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("stores")
      .select("id, name, code, address, phone, is_active, created_at")
      .order("name", { ascending: true });

    if (params?.isActive !== null && params?.isActive !== undefined) {
      query = query.eq("is_active", params.isActive);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as StoreAdminInfo[]) || [];
  }

  async countStores(params?: { isActive?: boolean | null }): Promise<number> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("stores")
      .select("id", { count: "exact", head: true });

    if (params?.isActive !== null && params?.isActive !== undefined) {
      query = query.eq("is_active", params.isActive);
    }

    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  }

  async createStore(payload: {
    name: string;
    code: string;
    address?: string | null;
    phone?: string | null;
    is_active?: boolean | null;
  }): Promise<StoreAdminInfo> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stores")
      .insert({
        name: payload.name,
        code: payload.code,
        address: payload.address ?? null,
        phone: payload.phone ?? null,
        is_active: payload.is_active ?? true,
      })
      .select("id, name, code, address, phone, is_active, created_at")
      .single();

    if (error) throw error;
    return data as StoreAdminInfo;
  }

  async updateStore(storeId: string, payload: {
    name?: string;
    code?: string;
    address?: string | null;
    phone?: string | null;
    is_active?: boolean | null;
  }): Promise<StoreAdminInfo> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stores")
      .update({
        name: payload.name,
        code: payload.code,
        address: payload.address ?? null,
        phone: payload.phone ?? null,
        is_active: payload.is_active,
      })
      .eq("id", storeId)
      .select("id, name, code, address, phone, is_active, created_at")
      .single();

    if (error) throw error;
    return data as StoreAdminInfo;
  }

  async deleteStore(storeId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("stores")
      .delete()
      .eq("id", storeId);

    if (error) throw error;
  }
}

export const storesAdminService: StoresAdminService = new SupabaseStoresAdminService();
