"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///   Description: Menu Management - Separated from Admin Dashboard
///-----------------------------------------------------------------
import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import {
  ChefHat,
  CloudUpload,
  Edit2,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

const DEFAULT_PRODUCT_IMAGE = "/file.svg";
const DEFAULT_CATEGORY_IMAGE = "/file.svg";

interface Category {
  id: string;
  name: string;
  name_th: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

interface Product {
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

interface Store {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
}

interface MasterProductIngredient {
  id: string;
  master_product_id: string;
  ingredient_name: string;
  ingredient_name_th: string | null;
  quantity_needed: number;
  unit_type: string;
  unit_id: string | null;
  measurement_units?: {
    name: string;
    name_th: string | null;
    abbreviation: string;
  } | null;
  notes: string | null;
  is_optional: boolean;
}

interface MasterIngredient {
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

interface MeasurementUnit {
  id: string;
  name: string;
  name_th: string | null;
  abbreviation: string | null;
}

export default function MenuManagementPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [ingredients, setIngredients] = useState<MasterProductIngredient[]>([]);
  const [masterIngredients, setMasterIngredients] = useState<MasterIngredient[]>([]);
  const [measurementUnits, setMeasurementUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey] = useState<"name" | "price" | "status">("name");
  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);

  // Modal states
  const [showProductModal, setShowProductModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showIngredientModal, setShowIngredientModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [managingIngredientsFor, setManagingIngredientsFor] = useState<Product | null>(null);

  // Form states
  const [productForm, setProductForm] = useState({
    name: "",
    name_th: "",
    description: "",
    image_url: "",
    base_price: "",
    master_category_id: "",
  });
  const [categoryForm, setCategoryForm] = useState({
    name: "",
    name_th: "",
    image_url: "",
  });

  const [ingredientForm, setIngredientForm] = useState({
    master_ingredient_id: "",
    ingredient_name: "",
    ingredient_name_th: "",
    quantity_needed: "1",
    unit_id: "",
    notes: "",
    is_optional: false,
  });

  // Product source state
  // Temporary options for new product
  const [tempOptions, setTempOptions] = useState<Array<{
    id: string;
    name: string;
    name_th: string;
    is_required: boolean;
    values: Array<{ id: string; label: string; label_th: string; price_delta: number }>;
  }>>([]);

  // Push to stores state
  const [selectedStores, setSelectedStores] = useState<string[]>([]);
  const [pushType, setPushType] = useState<"all" | "selected">("all");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/menu");
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load data");

      setCategories(payload.categories || []);
      setProducts(payload.products || []);
      setStores(payload.stores || []);
      setIngredients(payload.ingredients || []);
      setMasterIngredients(payload.masterIngredients || []);
      setMeasurementUnits(payload.measurementUnits || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load data");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Save Product
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.name.trim() || !productForm.master_category_id) {
      toast.error("Product name and category are required");
      return;
    }

    setSaving(true);
    try {
      const productData = {
        name: productForm.name,
        name_th: productForm.name_th || null,
        description: productForm.description || null,
        image_url: productForm.image_url || DEFAULT_PRODUCT_IMAGE,
        base_price: parseFloat(productForm.base_price) || 0,
        master_category_id: productForm.master_category_id,
      };

      let productId: string;

      if (editingProduct) {
        const response = await fetch("/api/admin/menu/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "product.update",
            id: editingProduct.id,
            data: productData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to update product");
        productId = editingProduct.id;
        toast.success("Product updated!");
      } else {
        const response = await fetch("/api/admin/menu/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "product.create",
            data: productData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to create product");
        productId = payload.productId;
        toast.success("Product created!");
      }

      if (tempOptions.length > 0) {
        const optionsResponse = await fetch("/api/admin/products/options", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, options: tempOptions }),
        });
        if (!optionsResponse.ok) {
          const errorData = await optionsResponse.json();
          throw new Error(errorData.error || "Failed to save options");
        }
      }

      closeProductModal();
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      toast.error("Category name is required");
      return;
    }

    setSaving(true);
    try {
      const categoryData = {
        name: categoryForm.name,
        name_th: categoryForm.name_th || null,
        image_url: categoryForm.image_url || DEFAULT_CATEGORY_IMAGE,
      };

      if (editingCategory) {
        const response = await fetch("/api/admin/menu/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "category.update",
            id: editingCategory.id,
            data: categoryData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to update category");
        toast.success("Category updated!");
      } else {
        const response = await fetch("/api/admin/menu/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "category.create",
            data: categoryData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to create category");
        toast.success("Category created!");
      }

      closeCategoryModal();
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  const handlePushToStores = async () => {
    const targetStores = pushType === "all"
      ? stores.filter((s) => s.is_active).map((s) => s.id)
      : selectedStores;

    if (targetStores.length === 0) {
      toast.error("Please select at least one store");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/admin/menu/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "products.push",
          storeIds: targetStores,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to push products");

      const pushCount = payload.pushCount || 0;
      const updateCount = payload.updateCount || 0;
      const ingredientPushCount = payload.ingredientPushCount || 0;

      if (pushCount > 0 || updateCount > 0 || ingredientPushCount > 0) {
        const message = [
          pushCount > 0 ? `${pushCount} new product(s)` : null,
          updateCount > 0 ? `${updateCount} updated product(s)` : null,
          ingredientPushCount > 0 ? `${ingredientPushCount} ingredient(s)` : null,
        ].filter(Boolean).join(", ");

        toast.success(`Pushed ${message} to ${targetStores.length} store(s)`);
      } else {
        toast.info("All products already exist in selected stores");
      }

      setSelectedStores([]);
    } catch (err) {
      console.error(err);
      toast.error("Failed to push: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  // Delete handlers
  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Delete this product? This will remove it from all stores.")) return;
    try {
      const response = await fetch("/api/admin/menu/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "product.delete", id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete product");
      toast.success("Product deleted!");
      fetchData();
    } catch (err) {
      toast.error("Failed to delete: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm("Delete this category? Products will be orphaned.")) return;
    try {
      const response = await fetch("/api/admin/menu/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "category.delete", id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete category");
      toast.success("Category deleted!");
      fetchData();
    } catch (err) {
      toast.error("Failed to delete: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  };

  const toggleProductActive = async (product: Product) => {
    try {
      const response = await fetch("/api/admin/menu/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "product.toggle",
          id: product.id,
          is_active: !product.is_active,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update status");
      toast.success(`Product ${product.is_active ? "deactivated" : "activated"}`);
      fetchData();
    } catch {
      toast.error("Failed to update status");
    }
  };

  // Modal helpers
  const openProductModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setProductForm({
        name: product.name,
        name_th: product.name_th || "",
        description: product.description || "",
        image_url: product.image_url || "",
        base_price: product.base_price.toString(),
        master_category_id: product.master_category_id,
      });
      loadProductOptionsForEdit(product.id);
    } else {
      setEditingProduct(null);
      setProductForm({
        name: "",
        name_th: "",
        description: "",
        image_url: "",
        base_price: "",
        master_category_id: categories[0]?.id || "",
      });
      setTempOptions([]);
    }
    setShowProductModal(true);
  };

  const closeProductModal = () => {
    setShowProductModal(false);
    setEditingProduct(null);
    setTempOptions([]);
    setProductForm({
      name: "",
      name_th: "",
      description: "",
      image_url: "",
      base_price: "",
      master_category_id: "",
    });
  };

  const openCategoryModal = (category?: Category) => {
    if (category) {
      setEditingCategory(category);
      setCategoryForm({
        name: category.name,
        name_th: category.name_th || "",
        image_url: category.image_url || "",
      });
    } else {
      setEditingCategory(null);
      setCategoryForm({ name: "", name_th: "", image_url: "" });
    }
    setShowCategoryModal(true);
  };

  const closeCategoryModal = () => {
    setShowCategoryModal(false);
    setEditingCategory(null);
    setCategoryForm({ name: "", name_th: "", image_url: "" });
  };

  const openIngredientModal = (product: Product) => {
    setManagingIngredientsFor(product);
    setShowIngredientModal(true);
  };

  const closeIngredientModal = () => {
    setShowIngredientModal(false);
    setManagingIngredientsFor(null);
    setIngredientForm({
      master_ingredient_id: "",
      ingredient_name: "",
      ingredient_name_th: "",
      quantity_needed: "1",
      unit_id: "",
      notes: "",
      is_optional: false,
    });
  };

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingIngredientsFor || !ingredientForm.master_ingredient_id) {
      toast.error("Please select an ingredient");
      return;
    }

    setSaving(true);
    try {
      const unit = measurementUnits.find((u) => u.id === ingredientForm.unit_id);
      const unitName = unit?.name.toLowerCase() || "";
      let unitType = "count";

      if (unitName.includes("gram") || unitName.includes("kg") || unitName.includes("kilogram")) {
        unitType = "weight";
      } else if (unitName.includes("liter") || unitName.includes("ml") || unitName.includes("milliliter")) {
        unitType = "volume";
      }

      const ingData = {
        master_product_id: managingIngredientsFor.id,
        master_ingredient_id: ingredientForm.master_ingredient_id,
        ingredient_name: ingredientForm.ingredient_name,
        ingredient_name_th: ingredientForm.ingredient_name_th || null,
        quantity_needed: parseFloat(ingredientForm.quantity_needed) || 1,
        unit_type: unitType,
        unit_id: ingredientForm.unit_id,
        notes: ingredientForm.notes || null,
        is_optional: ingredientForm.is_optional,
      };

      const response = await fetch("/api/admin/menu/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ingredient.add", data: ingData }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add ingredient");

      toast.success("Ingredient added!");
      setIngredientForm({
        master_ingredient_id: "",
        ingredient_name: "",
        ingredient_name_th: "",
        quantity_needed: "1",
        unit_id: "",
        notes: "",
        is_optional: false,
      });
      await fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  const handleDeleteIngredient = async (id: string) => {
    if (!confirm("Remove this ingredient requirement?")) return;
    try {
      const response = await fetch("/api/admin/menu/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ingredient.delete", id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to remove ingredient");
      toast.success("Ingredient removed!");
      await fetchData();
    } catch {
      toast.error("Failed to remove");
    }
  };

  const getProductIngredients = (productId: string): MasterProductIngredient[] => {
    return ingredients.filter((ing) => ing.master_product_id === productId);
  };

  const loadProductOptionsForEdit = async (productId: string) => {
    const response = await fetch(`/api/admin/catalog/options?productId=${productId}`);
    const payload = await response.json();
    if (!response.ok) {
      toast.error(payload.error || "Failed to load product options");
      return;
    }

    if (payload.options) {
      const options = payload.options as Array<{ id: string; name: string; name_th: string | null; is_required: boolean }>;
      const values = payload.values as Array<{ id: string; option_id: string; label: string; label_th: string | null; price_delta: number }>;
      const mapped = options.map((opt) => ({
        id: opt.id,
        name: opt.name,
        name_th: opt.name_th || "",
        is_required: opt.is_required,
        values: (values || [])
          .filter((v) => v.option_id === opt.id)
          .map((v) => ({
            id: v.id,
            label: v.label,
            label_th: v.label_th || "",
            price_delta: v.price_delta,
          })),
      }));
      setTempOptions(mapped);
    }
  };

  // Temporary option/ingredient helpers reserved for upcoming UI expansion

  const filteredProducts = useMemo(() => {
    const base = products.filter((p) => {
      const matchesCategory = filterCategory ? p.master_category_id === filterCategory : true;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = q
        ? p.name.toLowerCase().includes(q) || (p.name_th && p.name_th.toLowerCase().includes(q))
        : true;
      return matchesCategory && matchesSearch;
    });

    return [...base].sort((a, b) => {
      if (sortKey === "price") return (a.base_price || 0) - (b.base_price || 0);
      if (sortKey === "status") return Number(b.is_active) - Number(a.is_active);
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [products, filterCategory, searchQuery, sortKey]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#FDFDFD] flex items-center justify-center">
        <div className="w-14 h-14 rounded-[24px] bg-[#1a73e8]/10 animate-pulse" />
      </main>
    );
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (id: string) => {
    const colors = [
      "bg-blue-100 text-blue-700",
      "bg-purple-100 text-purple-700",
      "bg-pink-100 text-pink-700",
      "bg-green-100 text-green-700",
      "bg-orange-100 text-orange-700",
      "bg-amber-100 text-amber-700",
    ];
    return colors[id.charCodeAt(0) % colors.length];
  };

  return (
    <main className="min-h-screen bg-[#FDFDFD]">
      <div className="p-8 max-w-[1400px] mx-auto space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
          <div>
            <h2 className="text-3xl font-black text-gray-800">Menu Management</h2>
            <p className="text-sm text-gray-400 font-medium">Manage products, categories & ingredients</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/units"
              className="px-5 py-3 bg-gray-50 text-xs font-bold text-gray-600 rounded-2xl hover:bg-gray-100 transition-all"
            >
              Manage Units
            </Link>
            <button
              onClick={() => openProductModal()}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
            >
              <Plus size={16} />
              Add Product
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white p-5 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-gray-100/60 flex-1">
              <Search size={16} className="text-gray-400" />
              <input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-none text-sm focus:outline-none w-full text-gray-600 placeholder:text-gray-400"
              />
            </div>
            <select
              value={filterCategory || ""}
              onChange={(e) => setFilterCategory(e.target.value || null)}
              className="px-5 py-3 rounded-2xl bg-gray-100/60 text-sm font-medium text-gray-600 focus:outline-none lg:w-64"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            {/* Products Section */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-800">Products</h3>
              </div>

          {/* Products Table */}
          <div className="bg-white rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] overflow-hidden">
            {filteredProducts.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p>No products found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-400 uppercase text-[11px] font-bold tracking-widest">
                      <th className="px-6 py-4 text-left">Product</th>
                      <th className="px-6 py-4 text-left">Category</th>
                      <th className="px-6 py-4 text-right">Price</th>
                      <th className="px-6 py-4 text-center">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredProducts.map((product) => {
                      const category = categories.find((c) => c.id === product.master_category_id);
                      return (
                        <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-semibold text-sm ${getAvatarColor(product.id)}`}>
                                {product.image_url && product.image_url !== DEFAULT_PRODUCT_IMAGE ? (
                                  <Image
                                    src={product.image_url}
                                    alt={product.name}
                                    width={40}
                                    height={40}
                                    className="w-11 h-11 rounded-2xl object-cover"
                                  />
                                ) : (
                                  getInitials(product.name)
                                )}
                              </div>
                              <div>
                                <p className="font-semibold text-base text-gray-800">{product.name}</p>
                                {product.name_th && <p className="text-xs text-gray-400 mt-0.5">{product.name_th}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5 text-sm text-gray-500">{category?.name || "-"}</td>
                          <td className="px-6 py-5 text-right font-semibold text-gray-800">฿{product.base_price.toFixed(2)}</td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                              product.is_active
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-gray-100 text-gray-600"
                            }`}>
                              {product.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openProductModal(product)}
                                className="p-2.5 bg-gray-100 hover:bg-blue-50 rounded-2xl text-blue-600 transition-colors"
                                title="Edit"
                              >
                                <Edit2 size={18} />
                              </button>
                              <button
                                onClick={() => openIngredientModal(product)}
                                className="p-2.5 bg-gray-100 hover:bg-orange-50 rounded-2xl text-orange-600 transition-colors"
                                title="Ingredients"
                              >
                                <ChefHat size={18} />
                              </button>
                              <div className="relative">
                                <button
                                  onClick={() =>
                                    setOpenActionMenu(openActionMenu === product.id ? null : product.id)
                                  }
                                  className="p-2.5 bg-gray-100 hover:bg-gray-200 rounded-2xl text-gray-500 transition-colors"
                                  title="More actions"
                                >
                                  <MoreHorizontal size={18} />
                                </button>
                                {openActionMenu === product.id && (
                                  <div className="absolute right-0 mt-2 bg-white border border-gray-100 rounded-2xl shadow-lg z-10">
                                    <button
                                      onClick={() => {
                                        toggleProductActive(product);
                                        setOpenActionMenu(null);
                                      }}
                                      className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-50 first:rounded-t-2xl"
                                    >
                                      {product.is_active ? "Deactivate" : "Activate"}
                                    </button>
                                    <button
                                      onClick={() => {
                                        handleDeleteProduct(product.id);
                                        setOpenActionMenu(null);
                                      }}
                                      className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 last:rounded-b-2xl"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

            {/* Categories Section */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-800">Categories</h3>
                <button
                  onClick={() => openCategoryModal()}
                  className="flex items-center gap-2 px-5 py-3 bg-gray-50 text-xs font-bold text-gray-600 rounded-2xl hover:bg-gray-100 transition-all"
                >
                  <Plus size={16} />
                  Add Category
                </button>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="flex gap-4 min-w-max">
                  {categories.map((category) => {
                    const categoryProducts = products.filter((p) => p.master_category_id === category.id);
                    return (
                      <div key={category.id} className="bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-md transition-shadow w-64">
                        <div className="flex items-start gap-4 mb-4">
                          <div className="w-12 h-12 rounded-2xl overflow-hidden flex-shrink-0 bg-gray-50">
                            <Image
                              src={category.image_url || DEFAULT_CATEGORY_IMAGE}
                              alt={category.name}
                              width={48}
                              height={48}
                              className="w-12 h-12 object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-gray-800 truncate">{category.name}</h3>
                            {category.name_th && (
                              <p className="text-xs text-gray-400 truncate">{category.name_th}</p>
                            )}
                            <p className="text-xs font-bold text-blue-600 mt-1">
                              {categoryProducts.length} item{categoryProducts.length !== 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2 pt-2 border-t border-gray-50">
                          <button
                            onClick={() => openCategoryModal(category)}
                            className="flex-1 py-2 px-3 text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-2xl transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(category.id)}
                            className="flex-1 py-2 px-3 text-xs font-bold text-red-600 hover:bg-red-50 rounded-2xl transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Push to Stores Sidebar */}
          <aside className="lg:col-span-4 bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] sticky top-28">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 bg-blue-50/50 rounded-2xl flex items-center justify-center flex-shrink-0">
                <CloudUpload size={18} className="text-blue-600" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-800">Push Products</h2>
                <p className="text-xs text-gray-400 mt-1">
                  Sync master products with store catalogs.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-gray-50 rounded-2xl p-3">
                <label className="block text-xs font-bold text-gray-600 mb-2 uppercase tracking-widest">Target Audience</label>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      { id: "all", label: "All Active Stores", desc: `${stores.filter((s) => s.is_active).length} stores` },
                      { id: "selected", label: "Specific Stores", desc: "Select manually" },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.id}
                      className={`cursor-pointer p-3 rounded-2xl border-2 transition-all ${
                        pushType === opt.id
                          ? "bg-blue-50 border-blue-200"
                          : "bg-white border-gray-100 hover:border-blue-200"
                      }`}
                    >
                      <input
                        type="radio"
                        name="pushType"
                        value={opt.id}
                        checked={pushType === opt.id}
                        onChange={() => setPushType(opt.id)}
                        className="hidden"
                      />
                      <div className="text-sm font-bold text-gray-800">{opt.label}</div>
                      <div className="text-[11px] text-gray-400 mt-0.5 font-medium">{opt.desc}</div>
                    </label>
                  ))}
                </div>
              </div>

              {pushType === "selected" && (
                <div className="bg-gray-50 rounded-2xl p-3 max-h-56 overflow-y-auto">
                  <div className="grid grid-cols-1 gap-2">
                    {stores.map((store) => (
                      <label key={store.id} className="flex items-center gap-2 cursor-pointer p-2 hover:bg-white rounded-xl">
                        <input
                          type="checkbox"
                          checked={selectedStores.includes(store.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStores([...selectedStores, store.id]);
                            } else {
                              setSelectedStores(selectedStores.filter((s) => s !== store.id));
                            }
                          }}
                          className="rounded border-gray-200"
                        />
                        <span className="text-sm text-gray-700">{store.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={handlePushToStores}
                disabled={saving || (pushType === "selected" && selectedStores.length === 0)}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CloudUpload size={18} />
                    Push Updates Now
                  </>
                )}
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* MODALS */}

      {/* Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[999]">
          <div className="bg-white rounded-[32px] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white">
              <h2 className="text-lg font-bold text-gray-800">
                {editingProduct ? "Edit Product" : "New Product"}
              </h2>
              <button onClick={closeProductModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">Category</label>
                <select
                  value={productForm.master_category_id}
                  onChange={(e) => setProductForm({ ...productForm, master_category_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                  required
                >
                  <option value="">Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Name (EN)</label>
                  <input
                    type="text"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Name (TH)</label>
                  <input
                    type="text"
                    value={productForm.name_th}
                    onChange={(e) => setProductForm({ ...productForm, name_th: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Price (฿)</label>
                  <input
                    type="number"
                    value={productForm.base_price}
                    onChange={(e) => setProductForm({ ...productForm, base_price: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                    required
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-2">Image URL</label>
                  <input
                    type="url"
                    value={productForm.image_url}
                    onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">Description</label>
                <textarea
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                  rows={3}
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={closeProductModal}
                  className="flex-1 py-2.5 border border-gray-100 rounded-2xl text-gray-600 hover:bg-gray-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-[32px] max-w-md w-full shadow-2xl">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-800">
                {editingCategory ? "Edit Category" : "New Category"}
              </h2>
              <button onClick={closeCategoryModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">Name (EN)</label>
                <input
                  type="text"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">Name (TH)</label>
                <input
                  type="text"
                  value={categoryForm.name_th}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name_th: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-2">Image URL</label>
                <input
                  type="url"
                  value={categoryForm.image_url}
                  onChange={(e) => setCategoryForm({ ...categoryForm, image_url: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                />
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={closeCategoryModal}
                  className="flex-1 py-2.5 border border-gray-100 rounded-2xl text-gray-600 hover:bg-gray-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ingredient Modal */}
      {showIngredientModal && managingIngredientsFor && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-[32px] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white">
              <div>
                <h2 className="text-lg font-bold text-gray-800">Manage Ingredients</h2>
                <p className="text-sm text-gray-400">For: {managingIngredientsFor.name}</p>
              </div>
              <button onClick={closeIngredientModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-gray-800 mb-3">Current Ingredients</h3>
                <div className="space-y-2">
                  {getProductIngredients(managingIngredientsFor.id).length === 0 ? (
                    <p className="text-gray-400 text-sm italic">No ingredients added yet.</p>
                  ) : (
                    getProductIngredients(managingIngredientsFor.id).map((ing) => (
                      <div key={ing.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100">
                        <div>
                          <p className="font-medium text-gray-800">{ing.ingredient_name}</p>
                          <p className="text-xs text-gray-400">
                            {ing.quantity_needed} {ing.measurement_units?.abbreviation || ing.unit_type}
                            {ing.is_optional && " • Optional"}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteIngredient(ing.id)}
                          className="text-red-600 hover:bg-red-50 p-2 rounded-xl transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-6">
                <h3 className="font-semibold text-gray-800 mb-3">Add Ingredient</h3>
                <form onSubmit={handleAddIngredient} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-800 mb-2">Ingredient</label>
                    <select
                      value={ingredientForm.master_ingredient_id}
                      onChange={(e) => {
                        const selected = masterIngredients.find((ing) => ing.id === e.target.value);
                        setIngredientForm({
                          ...ingredientForm,
                          master_ingredient_id: e.target.value,
                          ingredient_name: selected?.name || "",
                          ingredient_name_th: selected?.name_th || "",
                          unit_id: selected?.base_unit_id || "",
                        });
                      }}
                      className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                      required
                    >
                      <option value="">Select an ingredient</option>
                      {masterIngredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>{ing.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-800 mb-2">Quantity</label>
                      <input
                        type="number"
                        value={ingredientForm.quantity_needed}
                        onChange={(e) =>
                          setIngredientForm({ ...ingredientForm, quantity_needed: e.target.value })
                        }
                        className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                        required
                        step="0.001"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-800 mb-2">Unit</label>
                      <select
                        value={ingredientForm.unit_id}
                        onChange={(e) =>
                          setIngredientForm({ ...ingredientForm, unit_id: e.target.value })
                        }
                        className="w-full px-4 py-2.5 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-200 focus:border-transparent"
                      >
                        <option value="">Select unit</option>
                        {measurementUnits.map((unit) => (
                          <option key={unit.id} value={unit.id}>{unit.abbreviation}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ingredientForm.is_optional}
                      onChange={(e) =>
                        setIngredientForm({ ...ingredientForm, is_optional: e.target.checked })
                      }
                      className="rounded border-gray-200"
                    />
                    <span className="text-sm text-gray-600">Optional Ingredient</span>
                  </label>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold disabled:opacity-50"
                  >
                    {saving ? "Adding..." : "Add Ingredient"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
