///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface ProductOption {
  id: string;
  product_id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  is_required: boolean;
  sort_order: number;
}

export interface ProductOptionValue {
  id: string;
  option_id: string;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
}

export interface AdminProductOptionsService {
  getSnapshot(productId: string): Promise<{ options: ProductOption[]; values: ProductOptionValue[] }>;
  createOption(payload: Omit<ProductOption, "id" | "sort_order"> & { sort_order: number }): Promise<void>;
  createValue(payload: Omit<ProductOptionValue, "id" | "sort_order"> & { sort_order: number }): Promise<void>;
  updateValue(valueId: string, payload: Partial<Pick<ProductOptionValue, "label" | "label_th" | "price_delta">>): Promise<void>;
  deleteOption(optionId: string): Promise<void>;
  deleteValue(valueId: string): Promise<void>;
  reorderOptions(order: Array<{ id: string; sort_order: number }>): Promise<void>;
  reorderValues(order: Array<{ id: string; sort_order: number }>): Promise<void>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminProductOptionsService implements AdminProductOptionsService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async getSnapshot(productId: string): Promise<{ options: ProductOption[]; values: ProductOptionValue[] }> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [optionsRes, valuesRes] = await Promise.all([
      adminClient
        .from("master_product_options")
        .select("id, product_id, name, name_th, description, is_required, sort_order")
        .eq("product_id", productId)
        .order("sort_order"),
      adminClient
        .from("master_product_option_values")
        .select("id, option_id, label, label_th, price_delta, sort_order")
        .order("sort_order"),
    ]);

    if (optionsRes.error) throw optionsRes.error;
    if (valuesRes.error) throw valuesRes.error;

    return {
      options: (optionsRes.data as ProductOption[]) || [],
      values: (valuesRes.data as ProductOptionValue[]) || [],
    };
  }

  async createOption(payload: Omit<ProductOption, "id" | "sort_order"> & { sort_order: number }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_product_options")
      .insert(payload);

    if (error) throw error;
  }

  async createValue(payload: Omit<ProductOptionValue, "id" | "sort_order"> & { sort_order: number }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_product_option_values")
      .insert(payload);

    if (error) throw error;
  }

  async updateValue(valueId: string, payload: Partial<Pick<ProductOptionValue, "label" | "label_th" | "price_delta">>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_product_option_values")
      .update(payload)
      .eq("id", valueId);

    if (error) throw error;
  }

  async deleteOption(optionId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    await adminClient
      .from("master_product_option_values")
      .delete()
      .eq("option_id", optionId);

    const { error } = await adminClient
      .from("master_product_options")
      .delete()
      .eq("id", optionId);

    if (error) throw error;
  }

  async deleteValue(valueId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_product_option_values")
      .delete()
      .eq("id", valueId);

    if (error) throw error;
  }

  async reorderOptions(order: Array<{ id: string; sort_order: number }>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    await Promise.all(
      order.map((item) =>
        adminClient
          .from("master_product_options")
          .update({ sort_order: item.sort_order })
          .eq("id", item.id)
      )
    );
  }

  async reorderValues(order: Array<{ id: string; sort_order: number }>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    await Promise.all(
      order.map((item) =>
        adminClient
          .from("master_product_option_values")
          .update({ sort_order: item.sort_order })
          .eq("id", item.id)
      )
    );
  }
}

export const adminProductOptionsService: AdminProductOptionsService = new SupabaseAdminProductOptionsService();
