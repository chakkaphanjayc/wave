///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";

export interface StoreProductDetailProduct {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
}

export interface StoreProductDetailStoreProduct {
  id: string;
  price: number | null;
  custom_price: number | null;
}

export interface StoreProductOption {
  id: string;
  master_option_id: string | null;
  name: string;
  name_th: string | null;
  base_price: number;
  is_required: boolean;
  sort_order: number;
}

export interface StoreProductOptionValue {
  id: string;
  option_id: string;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
}

export interface StoreProductDetail {
  product: StoreProductDetailProduct;
  storeProduct: StoreProductDetailStoreProduct | null;
  options: StoreProductOption[];
  optionValues: StoreProductOptionValue[];
}

export interface StoreProductDetailService {
  getProductDetail(params: {
    productId: string;
    storeId?: string | null;
  }): Promise<StoreProductDetail | null>;
}

export class SupabaseStoreProductDetailService implements StoreProductDetailService {
  async getProductDetail(params: {
    productId: string;
    storeId?: string | null;
  }): Promise<StoreProductDetail | null> {
    const adminClient = getAdminClient();
    const { data: productData, error: productError } = await adminClient
      .from("master_products")
      .select("id, name, name_th, description, image_url, base_price")
      .eq("id", params.productId)
      .maybeSingle();

    if (productError) throw productError;
    if (!productData) return null;

    if (!params.storeId) {
      return {
        product: productData as StoreProductDetailProduct,
        storeProduct: null,
        options: [],
        optionValues: [],
      };
    }

    const { data: storeProductData, error: storeProductError } = await adminClient
      .from("store_products")
      .select("id, price, custom_price")
      .eq("store_id", params.storeId)
      .eq("master_product_id", params.productId)
      .maybeSingle();

    if (storeProductError) throw storeProductError;

    if (!storeProductData) {
      return {
        product: productData as StoreProductDetailProduct,
        storeProduct: null,
        options: [],
        optionValues: [],
      };
    }

    let optionsData: StoreProductOption[] | null = null;
    const optionsResponse = await adminClient
      .from("store_product_options")
      .select("id, master_option_id, name, name_th, base_price, is_required, sort_order")
      .eq("store_product_id", storeProductData.id)
      .eq("is_visible", true)
      .eq("is_active", true)
      .order("sort_order");

    if (optionsResponse.error) throw optionsResponse.error;
    optionsData = (optionsResponse.data as StoreProductOption[]) || [];

    if (!optionsData || optionsData.length === 0) {
      const { data: masterOptions, error: masterOptionsError } = await adminClient
        .from("master_product_options")
        .select("id, name, name_th, is_required, sort_order")
        .eq("master_product_id", params.productId)
        .order("sort_order");

      if (masterOptionsError) throw masterOptionsError;

      if (masterOptions && masterOptions.length > 0) {
        const { error: insertOptionsError } = await adminClient
          .from("store_product_options")
          .insert(
            masterOptions.map((option) => ({
              store_product_id: storeProductData.id,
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
          );

        if (insertOptionsError) throw insertOptionsError;

        const refreshed = await adminClient
          .from("store_product_options")
          .select("id, master_option_id, name, name_th, base_price, is_required, sort_order")
          .eq("store_product_id", storeProductData.id)
          .eq("is_visible", true)
          .eq("is_active", true)
          .order("sort_order");

        if (refreshed.error) throw refreshed.error;
        optionsData = refreshed.data || [];
      }
    }

    let optionValues: StoreProductOptionValue[] = [];

    if (optionsData && optionsData.length > 0) {
      const optionIds = optionsData.map((option) => option.id);
      const { data: valueData, error: valueError } = await adminClient
        .from("store_product_option_values")
        .select("id, option_id, label, label_th, price_delta, sort_order")
        .in("option_id", optionIds)
        .eq("is_visible", true)
        .eq("is_available", true)
        .order("sort_order");

      if (valueError) throw valueError;
      optionValues = (valueData as StoreProductOptionValue[]) || [];

      if (optionValues.length === 0) {
        const optionByMasterId = new Map(
          optionsData
            .filter((option) => option.master_option_id)
            .map((option) => [option.master_option_id as string, option.id])
        );

        const masterKeys = Array.from(optionByMasterId.keys());
        if (masterKeys.length > 0) {
          const { data: masterValues, error: masterValuesError } = await adminClient
            .from("master_product_option_values")
            .select("id, option_id, label, label_th, price_delta, sort_order")
            .in("option_id", masterKeys);

          if (masterValuesError) throw masterValuesError;

          if (masterValues && masterValues.length > 0) {
            const inserts = masterValues.map((value) => ({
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

            const { error: insertValuesError } = await adminClient
              .from("store_product_option_values")
              .insert(inserts);

            if (insertValuesError) throw insertValuesError;

            const refreshedValues = await adminClient
              .from("store_product_option_values")
              .select("id, option_id, label, label_th, price_delta, sort_order")
              .in("option_id", optionIds)
              .eq("is_visible", true)
              .eq("is_available", true)
              .order("sort_order");

            if (refreshedValues.error) throw refreshedValues.error;
            optionValues = (refreshedValues.data as StoreProductOptionValue[]) || [];
          }
        }
      }
    }

    return {
      product: productData as StoreProductDetailProduct,
      storeProduct: storeProductData as StoreProductDetailStoreProduct,
      options: (optionsData as StoreProductOption[]) || [],
      optionValues,
    };
  }
}

export const storeProductDetailService: StoreProductDetailService = new SupabaseStoreProductDetailService();
