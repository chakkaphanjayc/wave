///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireStoreAccess, type UserSession } from "@/lib/auth/check-access";

export interface MasterProductOptionDto {
  id: string;
  master_product_id: string;
  name: string;
  name_th: string | null;
  is_required: boolean;
  sort_order: number;
}

export interface MasterProductOptionValueDto {
  id: string;
  option_id: string;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
}

export interface StoreProductOptionDto {
  id: string;
  store_product_id: string;
  master_option_id: string | null;
  name: string;
  name_th: string | null;
  is_required: boolean;
  allow_multiple: boolean;
  min_selections: number;
  max_selections: number | null;
  sort_order: number;
  is_active: boolean;
  is_visible: boolean;
  base_price?: number | null;
}

export interface StoreProductOptionValueDto {
  id: string;
  option_id: string;
  master_value_id: string | null;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
  is_available: boolean;
  is_visible: boolean;
  is_default: boolean;
}

export interface StoreProductOptionsSnapshot {
  storeProductId: string;
  masterOptions: MasterProductOptionDto[];
  masterValues: MasterProductOptionValueDto[];
  options: StoreProductOptionDto[];
  optionValues: StoreProductOptionValueDto[];
}

export interface StoreProductOptionsService {
  getSnapshot(params: { storeId: string; masterProductId: string }): Promise<StoreProductOptionsSnapshot>;
  createOption(params: {
    storeId: string;
    storeProductId: string;
    name: string;
    name_th?: string | null;
    is_required: boolean;
  }): Promise<void>;
  createValue(params: {
    storeId: string;
    optionId: string;
    label: string;
    label_th?: string | null;
    price_delta: number;
    sort_order: number;
  }): Promise<void>;
  updateOption(params: {
    storeId: string;
    optionId: string;
    payload: Partial<Pick<StoreProductOptionDto, "name" | "name_th" | "is_required" | "allow_multiple" | "min_selections" | "max_selections" | "sort_order" | "is_active" | "is_visible" | "base_price">>;
  }): Promise<void>;
  updateValue(params: {
    storeId: string;
    valueId: string;
    payload: Partial<Pick<StoreProductOptionValueDto, "label" | "label_th" | "price_delta" | "sort_order" | "is_available" | "is_visible" | "is_default">>;
  }): Promise<void>;
  deleteOption(params: { storeId: string; optionId: string }): Promise<void>;
  deleteValue(params: { storeId: string; valueId: string }): Promise<void>;
  resetOption(params: { storeId: string; optionId: string; masterOptionId: string }): Promise<void>;
  requireStoreAccess(storeId: string): Promise<UserSession>;
}

export class SupabaseStoreProductOptionsService implements StoreProductOptionsService {
  async requireStoreAccess(storeId: string): Promise<UserSession> {
    return requireStoreAccess(storeId);
  }

  async getSnapshot(params: { storeId: string; masterProductId: string }): Promise<StoreProductOptionsSnapshot> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    const { data: storeProduct, error: storeProductError } = await adminClient
      .from("store_products")
      .select("id, store_id")
      .eq("store_id", params.storeId)
      .eq("master_product_id", params.masterProductId)
      .maybeSingle();

    if (storeProductError) throw storeProductError;
    if (!storeProduct) {
      throw new Error("Store product not found");
    }

    const [masterOptionsRes, masterValuesRes, storeOptionsRes] = await Promise.all([
      adminClient
        .from("master_product_options")
        .select("id, master_product_id, name, name_th, is_required, sort_order")
        .eq("master_product_id", params.masterProductId)
        .order("sort_order"),
      adminClient
        .from("master_product_option_values")
        .select("id, option_id, label, label_th, price_delta, sort_order")
        .order("sort_order"),
      adminClient
        .from("store_product_options")
        .select("id, store_product_id, master_option_id, name, name_th, is_required, allow_multiple, min_selections, max_selections, sort_order, is_active, is_visible, base_price")
        .eq("store_product_id", storeProduct.id)
        .order("sort_order"),
    ]);

    if (masterOptionsRes.error) throw masterOptionsRes.error;
    if (masterValuesRes.error) throw masterValuesRes.error;
    if (storeOptionsRes.error) throw storeOptionsRes.error;

    const masterOptions = (masterOptionsRes.data as MasterProductOptionDto[]) || [];
    const masterValues = (masterValuesRes.data as MasterProductOptionValueDto[]) || [];
    let storeOptions = (storeOptionsRes.data as StoreProductOptionDto[]) || [];

    const missingMasterOptions = masterOptions.filter((option) =>
      !storeOptions.some((storeOption) => storeOption.master_option_id === option.id)
    );

    if (missingMasterOptions.length > 0) {
      const { data: insertedOptions, error: insertOptionsError } = await adminClient
        .from("store_product_options")
        .insert(
          missingMasterOptions.map((option) => ({
            store_product_id: storeProduct.id,
            master_option_id: option.id,
            name: option.name,
            name_th: option.name_th,
            is_required: option.is_required,
            allow_multiple: false,
            min_selections: 0,
            max_selections: null,
            sort_order: option.sort_order,
            is_active: true,
            is_visible: true,
            base_price: 0,
          }))
        )
        .select("id, store_product_id, master_option_id, name, name_th, is_required, allow_multiple, min_selections, max_selections, sort_order, is_active, is_visible, base_price");

      if (insertOptionsError) throw insertOptionsError;
      storeOptions = [...storeOptions, ...((insertedOptions as StoreProductOptionDto[]) || [])];
    }

    let storeValues: StoreProductOptionValueDto[] = [];
    if (storeOptions.length > 0) {
      const { data: storeValuesRes, error: storeValuesError } = await adminClient
        .from("store_product_option_values")
        .select("id, option_id, master_value_id, label, label_th, price_delta, sort_order, is_available, is_visible, is_default")
        .in("option_id", storeOptions.map((option) => option.id));

      if (storeValuesError) throw storeValuesError;
      storeValues = (storeValuesRes as StoreProductOptionValueDto[]) || [];
    }

    const optionByMasterId = new Map(storeOptions.map((option) => [option.master_option_id, option.id]));
    const missingMasterValues = masterValues.filter((value) => {
      const optionId = optionByMasterId.get(value.option_id);
      if (!optionId) return false;
      return !storeValues.some((storeValue) => storeValue.master_value_id === value.id && storeValue.option_id === optionId);
    });

    if (missingMasterValues.length > 0) {
      const inserts = missingMasterValues.map((value) => ({
        option_id: optionByMasterId.get(value.option_id) as string,
        master_value_id: value.id,
        label: value.label,
        label_th: value.label_th,
        price_delta: value.price_delta,
        sort_order: value.sort_order,
        is_available: true,
        is_visible: true,
        is_default: false,
      }));

      const { data: insertedValues, error: insertValuesError } = await adminClient
        .from("store_product_option_values")
        .insert(inserts)
        .select("id, option_id, master_value_id, label, label_th, price_delta, sort_order, is_available, is_visible, is_default");

      if (insertValuesError) throw insertValuesError;
      storeValues = [...storeValues, ...((insertedValues as StoreProductOptionValueDto[]) || [])];
    }

    return {
      storeProductId: storeProduct.id,
      masterOptions,
      masterValues,
      options: storeOptions.sort((a, b) => a.sort_order - b.sort_order),
      optionValues: storeValues.sort((a, b) => a.sort_order - b.sort_order),
    };
  }

  async createOption(params: {
    storeId: string;
    storeProductId: string;
    name: string;
    name_th?: string | null;
    is_required: boolean;
  }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    const { data: storeProduct, error: storeProductError } = await adminClient
      .from("store_products")
      .select("id, store_id")
      .eq("id", params.storeProductId)
      .maybeSingle();

    if (storeProductError) throw storeProductError;
    if (!storeProduct || storeProduct.store_id !== params.storeId) {
      throw new Error("Store product not found");
    }

    const { data: existingOptions } = await adminClient
      .from("store_product_options")
      .select("id")
      .eq("store_product_id", params.storeProductId);

    const sortOrder = existingOptions?.length ?? 0;

    const { error } = await adminClient
      .from("store_product_options")
      .insert({
        store_product_id: params.storeProductId,
        master_option_id: null,
        name: params.name,
        name_th: params.name_th ?? null,
        is_required: params.is_required,
        allow_multiple: false,
        min_selections: 0,
        max_selections: null,
        sort_order: sortOrder,
        is_active: true,
        is_visible: true,
        base_price: 0,
      });

    if (error) throw error;
  }

  async createValue(params: {
    storeId: string;
    optionId: string;
    label: string;
    label_th?: string | null;
    price_delta: number;
    sort_order: number;
  }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    await this.assertOptionStoreAccess(adminClient, params.storeId, params.optionId);

    const { error } = await adminClient
      .from("store_product_option_values")
      .insert({
        option_id: params.optionId,
        master_value_id: null,
        label: params.label,
        label_th: params.label_th ?? null,
        price_delta: params.price_delta,
        sort_order: params.sort_order,
        is_available: true,
        is_visible: true,
        is_default: false,
      });

    if (error) throw error;
  }

  async updateOption(params: {
    storeId: string;
    optionId: string;
    payload: Partial<Pick<StoreProductOptionDto, "name" | "name_th" | "is_required" | "allow_multiple" | "min_selections" | "max_selections" | "sort_order" | "is_active" | "is_visible" | "base_price">>;
  }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    await this.assertOptionStoreAccess(adminClient, params.storeId, params.optionId);

    const { error } = await adminClient
      .from("store_product_options")
      .update(params.payload)
      .eq("id", params.optionId);

    if (error) throw error;
  }

  async updateValue(params: {
    storeId: string;
    valueId: string;
    payload: Partial<Pick<StoreProductOptionValueDto, "label" | "label_th" | "price_delta" | "sort_order" | "is_available" | "is_visible" | "is_default">>;
  }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    await this.assertValueStoreAccess(adminClient, params.storeId, params.valueId);

    const { error } = await adminClient
      .from("store_product_option_values")
      .update(params.payload)
      .eq("id", params.valueId);

    if (error) throw error;
  }

  async deleteOption(params: { storeId: string; optionId: string }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    await this.assertOptionStoreAccess(adminClient, params.storeId, params.optionId);

    const { error } = await adminClient
      .from("store_product_options")
      .delete()
      .eq("id", params.optionId);

    if (error) throw error;
  }

  async deleteValue(params: { storeId: string; valueId: string }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    await this.assertValueStoreAccess(adminClient, params.storeId, params.valueId);

    const { error } = await adminClient
      .from("store_product_option_values")
      .delete()
      .eq("id", params.valueId);

    if (error) throw error;
  }

  async resetOption(params: { storeId: string; optionId: string; masterOptionId: string }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    await this.assertOptionStoreAccess(adminClient, params.storeId, params.optionId);

    const { data: masterOption, error: masterOptionError } = await adminClient
      .from("master_product_options")
      .select("id, name, name_th, is_required, sort_order")
      .eq("id", params.masterOptionId)
      .maybeSingle();

    if (masterOptionError) throw masterOptionError;
    if (!masterOption) throw new Error("Master option not found");

    const { data: masterValues, error: masterValuesError } = await adminClient
      .from("master_product_option_values")
      .select("id, option_id, label, label_th, price_delta, sort_order")
      .eq("option_id", params.masterOptionId);

    if (masterValuesError) throw masterValuesError;

    const { error: updateError } = await adminClient
      .from("store_product_options")
      .update({
        name: masterOption.name,
        name_th: masterOption.name_th,
        is_required: masterOption.is_required,
        allow_multiple: false,
        min_selections: 0,
        max_selections: null,
        sort_order: masterOption.sort_order,
        is_active: true,
        is_visible: true,
        base_price: 0,
      })
      .eq("id", params.optionId);

    if (updateError) throw updateError;

    const { error: deleteValuesError } = await adminClient
      .from("store_product_option_values")
      .delete()
      .eq("option_id", params.optionId);

    if (deleteValuesError) throw deleteValuesError;

    if (masterValues && masterValues.length > 0) {
      const inserts = masterValues.map((value) => ({
        option_id: params.optionId,
        master_value_id: value.id,
        label: value.label,
        label_th: value.label_th,
        price_delta: value.price_delta,
        sort_order: value.sort_order,
        is_available: true,
        is_visible: true,
        is_default: false,
      }));

      const { error: insertError } = await adminClient
        .from("store_product_option_values")
        .insert(inserts);

      if (insertError) throw insertError;
    }
  }

  private async assertOptionStoreAccess(adminClient: ReturnType<typeof getAdminClient>, storeId: string, optionId: string) {
    const { data: optionData, error: optionError } = await adminClient
      .from("store_product_options")
      .select("id, store_product_id")
      .eq("id", optionId)
      .maybeSingle();

    if (optionError) throw optionError;
    if (!optionData) throw new Error("Option not found");

    const { data: storeProduct, error: storeProductError } = await adminClient
      .from("store_products")
      .select("id, store_id")
      .eq("id", optionData.store_product_id)
      .maybeSingle();

    if (storeProductError) throw storeProductError;
    if (!storeProduct || storeProduct.store_id !== storeId) {
      throw new Error("Store access required");
    }
  }

  private async assertValueStoreAccess(adminClient: ReturnType<typeof getAdminClient>, storeId: string, valueId: string) {
    const { data: valueData, error: valueError } = await adminClient
      .from("store_product_option_values")
      .select("id, option_id")
      .eq("id", valueId)
      .maybeSingle();

    if (valueError) throw valueError;
    if (!valueData) throw new Error("Value not found");

    await this.assertOptionStoreAccess(adminClient, storeId, valueData.option_id);
  }
}

export const storeProductOptionsService: StoreProductOptionsService = new SupabaseStoreProductOptionsService();
