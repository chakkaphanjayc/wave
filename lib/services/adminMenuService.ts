///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface AdminMenuCategory {
  id: string;
  name: string;
  name_th: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface AdminMenuProduct {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
  master_category_id: string;
  is_active: boolean;
  sort_order: number;
}

export interface AdminMenuStore {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
}

export interface AdminMenuMeasurementUnit {
  id: string;
  name: string;
  name_th: string | null;
  abbreviation: string | null;
}

export interface AdminMenuMasterIngredient {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  description_th: string | null;
  category: string | null;
  base_unit_id: string | null;
  image_url: string | null;
  is_active: boolean;
}

export interface AdminMenuMasterProductIngredient {
  id: string;
  master_product_id: string;
  master_ingredient_id: string;
  ingredient_name: string;
  ingredient_name_th: string | null;
  quantity_needed: number;
  unit_type: string;
  unit_id: string | null;
  notes: string | null;
  is_optional: boolean;
  measurement_units?: {
    name: string;
    name_th: string | null;
    abbreviation: string;
  } | null;
}

export interface AdminMenuCentralStockItem {
  id: string;
  item_name: string;
  item_name_th: string | null;
  item_sku: string | null;
  product_id: string | null;
  quantity_in_stock: number;
  unit_cost: number | null;
  master_products?: {
    id: string;
    name: string;
    name_th: string | null;
  } | null;
}

export interface AdminMenuSnapshot {
  categories: AdminMenuCategory[];
  products: AdminMenuProduct[];
  stores: AdminMenuStore[];
  ingredients: AdminMenuMasterProductIngredient[];
  masterIngredients: AdminMenuMasterIngredient[];
  measurementUnits: AdminMenuMeasurementUnit[];
  centralStock: AdminMenuCentralStockItem[];
}

export interface AdminMenuService {
  listSnapshot(): Promise<AdminMenuSnapshot>;
  createProduct(payload: Omit<AdminMenuProduct, "id" | "sort_order" | "is_active">): Promise<string>;
  updateProduct(productId: string, payload: Partial<AdminMenuProduct>): Promise<void>;
  deleteProduct(productId: string): Promise<void>;
  toggleProductActive(productId: string, isActive: boolean): Promise<void>;
  createCategory(payload: Omit<AdminMenuCategory, "id" | "sort_order" | "is_active">): Promise<void>;
  updateCategory(categoryId: string, payload: Partial<AdminMenuCategory>): Promise<void>;
  deleteCategory(categoryId: string): Promise<void>;
  addIngredient(payload: Omit<AdminMenuMasterProductIngredient, "id" | "measurement_units">): Promise<void>;
  deleteIngredient(ingredientId: string): Promise<void>;
  createMasterIngredient(payload: Omit<AdminMenuMasterIngredient, "id" | "is_active">): Promise<void>;
  updateMasterIngredient(ingredientId: string, payload: Partial<AdminMenuMasterIngredient>): Promise<void>;
  pushProductsToStores(params: { storeIds: string[] }): Promise<{ pushCount: number; updateCount: number; ingredientPushCount: number }>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminMenuService implements AdminMenuService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listSnapshot(): Promise<AdminMenuSnapshot> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [catRes, prodRes, storeRes, ingRes, masterIngRes, unitRes, centralRes] = await Promise.all([
      adminClient.from("master_categories").select("*").order("sort_order"),
      adminClient.from("master_products").select("*").order("sort_order"),
      adminClient.from("stores").select("id, name, code, is_active").order("name"),
      adminClient
        .from("master_product_ingredients")
        .select(
          `*,
          measurement_units!unit_id(
            name,
            name_th,
            abbreviation
          )`
        ),
      adminClient.from("master_ingredients").select("*").order("name"),
      adminClient.from("measurement_units").select("id, name, name_th, abbreviation").order("name"),
      adminClient
        .from("central_stock")
        .select(
          `
            id,
            item_name,
            item_name_th,
            item_sku,
            product_id,
            quantity_in_stock,
            unit_cost,
            master_products (id, name, name_th)
          `
        )
        .order("item_name"),
    ]);

    if (catRes.error) throw catRes.error;
    if (prodRes.error) throw prodRes.error;
    if (storeRes.error) throw storeRes.error;
    if (ingRes.error) throw ingRes.error;
    if (masterIngRes.error) throw masterIngRes.error;
    if (unitRes.error) throw unitRes.error;
    if (centralRes.error) throw centralRes.error;

    const rawCentral = (centralRes.data || []) as Array<AdminMenuCentralStockItem & { master_products?: Array<{ id: string; name: string; name_th: string | null }> | null }>;
    const centralStock = rawCentral.map((item) => ({
      ...item,
      master_products: Array.isArray(item.master_products) && item.master_products.length > 0 ? item.master_products[0] : null,
    }));

    return {
      categories: (catRes.data as AdminMenuCategory[]) || [],
      products: (prodRes.data as AdminMenuProduct[]) || [],
      stores: (storeRes.data as AdminMenuStore[]) || [],
      ingredients: (ingRes.data as AdminMenuMasterProductIngredient[]) || [],
      masterIngredients: (masterIngRes.data as AdminMenuMasterIngredient[]) || [],
      measurementUnits: (unitRes.data as AdminMenuMeasurementUnit[]) || [],
      centralStock,
    };
  }

  async createProduct(payload: Omit<AdminMenuProduct, "id" | "sort_order" | "is_active">): Promise<string> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data: sortData } = await adminClient
      .from("master_products")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);

    const nextSort = (sortData && sortData[0]?.sort_order ? sortData[0].sort_order : 0) + 1;

    const { data, error } = await adminClient
      .from("master_products")
      .insert({
        ...payload,
        sort_order: nextSort,
        is_active: true,
      })
      .select("id")
      .single();

    if (error) throw error;
    return data.id as string;
  }

  async updateProduct(productId: string, payload: Partial<AdminMenuProduct>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_products")
      .update(payload)
      .eq("id", productId);

    if (error) throw error;
  }

  async deleteProduct(productId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    await adminClient
      .from("store_products")
      .delete()
      .eq("master_product_id", productId);

    const { error } = await adminClient
      .from("master_products")
      .delete()
      .eq("id", productId);

    if (error) throw error;
  }

  async toggleProductActive(productId: string, isActive: boolean): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_products")
      .update({ is_active: isActive })
      .eq("id", productId);

    if (error) throw error;
  }

  async createCategory(payload: Omit<AdminMenuCategory, "id" | "sort_order" | "is_active">): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data: sortData } = await adminClient
      .from("master_categories")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);

    const nextSort = (sortData && sortData[0]?.sort_order ? sortData[0].sort_order : 0) + 1;

    const { error } = await adminClient
      .from("master_categories")
      .insert({
        ...payload,
        sort_order: nextSort,
        is_active: true,
      });

    if (error) throw error;
  }

  async updateCategory(categoryId: string, payload: Partial<AdminMenuCategory>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_categories")
      .update(payload)
      .eq("id", categoryId);

    if (error) throw error;
  }

  async deleteCategory(categoryId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_categories")
      .delete()
      .eq("id", categoryId);

    if (error) throw error;
  }

  async addIngredient(payload: Omit<AdminMenuMasterProductIngredient, "id" | "measurement_units">): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_product_ingredients")
      .insert(payload);

    if (error) throw error;
  }

  async deleteIngredient(ingredientId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_product_ingredients")
      .delete()
      .eq("id", ingredientId);

    if (error) throw error;
  }

  async createMasterIngredient(payload: Omit<AdminMenuMasterIngredient, "id" | "is_active">): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_ingredients")
      .insert({
        ...payload,
        is_active: true,
      });

    if (error) throw error;
  }

  async updateMasterIngredient(ingredientId: string, payload: Partial<AdminMenuMasterIngredient>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("master_ingredients")
      .update(payload)
      .eq("id", ingredientId);

    if (error) throw error;
  }

  async pushProductsToStores(params: { storeIds: string[] }): Promise<{ pushCount: number; updateCount: number; ingredientPushCount: number }> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data: products, error: productsError } = await adminClient
      .from("master_products")
      .select("id, name, name_th");
    if (productsError) throw productsError;

    const { data: masterIngredients, error: masterIngredientsError } = await adminClient
      .from("master_ingredients")
      .select("id, name, name_th, category, base_unit_id");
    if (masterIngredientsError) throw masterIngredientsError;

    const { data: unitData, error: unitError } = await adminClient
      .from("measurement_units")
      .select("id")
      .order("sort_order", { ascending: true })
      .limit(1);
    if (unitError) throw unitError;

    const defaultUnitId = unitData && unitData[0]?.id ? unitData[0].id : null;

    let pushCount = 0;
    let updateCount = 0;
    let ingredientPushCount = 0;

    for (const storeId of params.storeIds) {
      const { data: existingProducts, error: existingError } = await adminClient
        .from("store_products")
        .select("id, master_product_id")
        .eq("store_id", storeId);
      if (existingError) throw existingError;

      const existingMap = new Map((existingProducts || []).map((p) => [p.master_product_id, p.id]));

      const newProducts = (products || []).filter((p) => !existingMap.has(p.id));
      const existingProductsToUpdate = (products || []).filter((p) => existingMap.has(p.id));

      if (newProducts.length > 0) {
        const inserts = newProducts.map((p) => ({
          store_id: storeId,
          master_product_id: p.id,
          is_available: false,
          is_visible: true,
        }));

        const { error } = await adminClient.from("store_products").insert(inserts);
        if (error) throw error;
        pushCount += newProducts.length;
      }

      if (existingProductsToUpdate.length > 0) {
        for (const product of existingProductsToUpdate) {
          const storeProductId = existingMap.get(product.id);
          if (storeProductId) {
            await adminClient
              .from("store_products")
              .update({ is_visible: true })
              .eq("id", storeProductId);

            updateCount++;

            await adminClient.from("store_notifications").insert({
              store_id: storeId,
              notification_type: "product_update",
              title: "สินค้ามีการอัพเดท",
              message: `สินค้า "${product.name_th || product.name}" ได้รับการอัพเดทจาก Admin แล้ว`,
              related_product_id: product.id,
              is_read: false,
            });
          }
        }
      }

      const newProductIds = newProducts.map((p) => p.id);
      if (newProductIds.length > 0) {
        const { data: requiredIngredients, error: reqError } = await adminClient
          .from("master_product_ingredients")
          .select("ingredient_name, ingredient_name_th")
          .in("master_product_id", newProductIds)
          .eq("is_optional", false);
        if (reqError) throw reqError;

        if (requiredIngredients && requiredIngredients.length > 0) {
          const uniqueIngredientNames = [
            ...new Set(requiredIngredients.map((ing) => ing.ingredient_name.toLowerCase())),
          ];

          const { data: existingInventory, error: invError } = await adminClient
            .from("inventory_items")
            .select("name, name_th")
            .eq("store_id", storeId);
          if (invError) throw invError;

          const existingInventoryNames = new Set(
            (existingInventory || []).flatMap((item) => [
              item.name.toLowerCase(),
              ...(item.name_th ? [item.name_th.toLowerCase()] : []),
            ])
          );

          const ingredientsToAdd = (masterIngredients || []).filter((mi) => {
            const miNameLower = mi.name.toLowerCase();
            const miNameThLower = mi.name_th?.toLowerCase();

            const matchesRequired = uniqueIngredientNames.some((reqName) => {
              return (
                reqName === miNameLower ||
                (miNameThLower && reqName === miNameThLower) ||
                miNameLower.includes(reqName) ||
                reqName.includes(miNameLower)
              );
            });

            const notInStore =
              !existingInventoryNames.has(miNameLower) &&
              (!miNameThLower || !existingInventoryNames.has(miNameThLower));

            return matchesRequired && notInStore;
          });

          if (ingredientsToAdd.length > 0) {
            const inventoryInserts = ingredientsToAdd.map((mi) => ({
              store_id: storeId,
              name: mi.name,
              name_th: mi.name_th,
              current_quantity: 0,
              min_stock_level: 10,
              unit_cost: 0,
              base_unit_id: mi.base_unit_id || defaultUnitId,
              is_ingredient: true,
              is_sellable: false,
              category: mi.category,
              master_ingredient_id: mi.id,
            }));

            const { error: insertError } = await adminClient
              .from("inventory_items")
              .insert(inventoryInserts);

            if (!insertError) {
              ingredientPushCount += ingredientsToAdd.length;
            }
          }
        }
      }
    }

    return { pushCount, updateCount, ingredientPushCount };
  }
}

export const adminMenuService: AdminMenuService = new SupabaseAdminMenuService();
