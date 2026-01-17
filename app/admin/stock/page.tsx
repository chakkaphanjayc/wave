"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-09
///   Description: Professional Central Warehouse - Standalone stock with all features
///-----------------------------------------------------------------

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  IconPackage,
  IconEdit,
  IconSearch,
  IconTrendingUp,
  IconTrendingDown,
  IconFileText,
  IconArrowsExchange,
  IconPlus,
  IconDownload,
  IconRefresh,
  IconAlertTriangle,
  IconChevronUp,
  IconChevronDown,
  IconFilter,
} from "@tabler/icons-react";

interface CentralStock {
  id: string;
  product_id: string | null;
  item_name: string | null;
  item_name_th: string | null;
  item_sku: string | null;
  category: string | null;
  category_id: string | null;
  barcode: string | null;
  batch_number: string | null;
  expiry_date: string | null;
  location: string | null;
  location_id: string | null;
  quantity_in_stock: number;
  unit_id: string | null;
  minimum_quantity: number;
  reorder_point: number;
  maximum_quantity: number;
  unit_cost: number | null;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  is_overstocked: boolean;
  supplier_sku: string | null;
  last_supplier_id: string | null;
  created_at: string;
  master_products?: { id: string; name: string; name_th: string; sku: string };
  measurement_units?: { id: string; name: string; name_th: string; abbreviation: string };
  suppliers?: { id: string; name: string; name_th: string };
}

interface Movement {
  id: string;
  quantity_change: number;
  quantity_after: number;
  movement_type: string;
  notes: string | null;
  created_at: string;
  stores?: { name: string; code: string };
}

interface MeasurementUnit { id: string; name: string; name_th: string | null; abbreviation: string | null }
interface Supplier {
  id: string;
  name: string;
  name_th: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
}

type StockStatus = "all" | "low" | "out" | "normal" | "overstocked" | "expiring";

interface Category {
  id: string;
  code: string;
  name: string;
  name_th: string | null;
}

interface StorageLocation {
  id: string;
  code: string;
  name: string;
  name_th: string | null;
  zone?: string;
  warehouse_id?: string | null;
}

export default function CentralStockPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [stocks, setStocks] = useState<CentralStock[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<StorageLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [stockStatus, setStockStatus] = useState<StockStatus>("all");
  const [sortColumn, setSortColumn] = useState<"name" | "sku" | "category" | "quantity" | "cost" | "status" | "date">("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [showCategoryFilterMenu, setShowCategoryFilterMenu] = useState(false);
  const [showLocationFilterMenu, setShowLocationFilterMenu] = useState(false);
  const [showStatusFilterMenu, setShowStatusFilterMenu] = useState(false);
  const [selectedStock, setSelectedStock] = useState<CentralStock | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [warehouses, setWarehouses] = useState<Array<{id:string; name:string; warehouse_type:string}>>([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const pageSize = 50;

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showMovementsModal, setShowMovementsModal] = useState(false);
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Adjust form states
  const [adjustQuantity, setAdjustQuantity] = useState("");
  const [movementType, setMovementType] = useState("purchase");
  const [adjustNotes, setAdjustNotes] = useState("");

  // Add form states (custom item - standalone mode)
  const [addItemName, setAddItemName] = useState("");
  const [addItemNameTh, setAddItemNameTh] = useState("");
  const [addSku, setAddSku] = useState("");
  const [addCategoryId, setAddCategoryId] = useState("");
  const [addBarcode, setAddBarcode] = useState("");
  const [addLocationId, setAddLocationId] = useState("");
  const [addInitialQty, setAddInitialQty] = useState("0");
  const [addUnitId, setAddUnitId] = useState("");
  const [addMin, setAddMin] = useState("100");
  const [addReorder, setAddReorder] = useState("200");
  const [addMax, setAddMax] = useState("1000");
  const [addUnitCost, setAddUnitCost] = useState("");
  const [addSupplierId, setAddSupplierId] = useState("");
  const [addBatchNumber, setAddBatchNumber] = useState("");
  const [addExpiryDate, setAddExpiryDate] = useState("");

  // Unit modal states
  const [unitName, setUnitName] = useState("");
  const [unitNameTh, setUnitNameTh] = useState("");
  const [unitAbbr, setUnitAbbr] = useState("");

  // Supplier modal states
  const [supplierName, setSupplierName] = useState("");
  const [supplierNameTh, setSupplierNameTh] = useState("");
  const [supplierContact, setSupplierContact] = useState("");
  const [supplierEmail, setSupplierEmail] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");

  // Category modal states
  const [categoryCode, setCategoryCode] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryNameTh, setCategoryNameTh] = useState("");

  // Location modal states
  const [locationCode, setLocationCode] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locationNameTh, setLocationNameTh] = useState("");
  const [locationZone, setLocationZone] = useState("");

  // Edit item states
  const [editStock, setEditStock] = useState<CentralStock | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/stock?warehouseId=${selectedWarehouse || ""}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load stock data");

      setStocks(payload.stocks || []);
      setUnits(payload.units || []);
      setSuppliers(payload.suppliers || []);
      setCategories(payload.categories || []);
      setLocations(payload.locations || []);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load stock data";
      console.error("Fetch error:", error);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [selectedWarehouse]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Load warehouses (stores) and set selected warehouse from URL
  useEffect(() => {
    const loadWarehouses = async () => {
      try {
        const response = await fetch("/api/admin/stock/warehouses");
        const payload = await response.json();
        const wh = (payload.warehouses || []) as Array<{ id: string; name: string; warehouse_type: string }>;
        setWarehouses(wh);
        
        // Get warehouse from URL params or default to CENTRAL
        const whParam = searchParams?.get('warehouse');
        if (whParam) {
          setSelectedWarehouse(whParam);
        } else {
          const central = wh.find((w) => w.warehouse_type === 'CENTRAL');
          if (central) setSelectedWarehouse(central.id);
          else if (wh.length) setSelectedWarehouse(wh[0].id);
        }
      } catch (err) {
        console.error('Failed to load warehouses', err);
      }
    };

    loadWarehouses();
  }, [searchParams]);

  // Update URL when warehouse changes
  const handleWarehouseChange = (warehouseId: string | null) => {
    setSelectedWarehouse(warehouseId);
    setPageNum(1); // Reset pagination
    if (warehouseId) {
      router.push(`?warehouse=${warehouseId}`, { scroll: false });
    } else {
      router.push('?', { scroll: false });
    }
  };

  const fetchMovements = async (stockId: string) => {
    const response = await fetch(`/api/admin/stock/movements?stockId=${stockId}`);
    const payload = await response.json();
    if (!response.ok) {
      toast.error(payload.error || "Failed to load movements");
      return;
    }
    setMovements(payload.movements || []);
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStock || !adjustQuantity) {
      toast.error("Please fill all required fields");
      return;
    }

    const quantity = parseFloat(adjustQuantity);

    try {
      const response = await fetch("/api/admin/stock/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stockId: selectedStock.id,
          quantityChange: quantity,
          movementType,
          notes: adjustNotes || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update stock");

      toast.success("Stock updated successfully");
      setShowAdjustModal(false);
      setAdjustQuantity("0");
      setAdjustNotes("");
      setMovementType("purchase");
      setSelectedStock(null);
      fetchData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update stock";
      toast.error(message);
    }
  };

  const handleAddCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addItemName.trim()) {
      toast.error("กรุณาใส่ชื่อสินค้า");
      return;
    }

    try {
      const response = await fetch("/api/admin/stock/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rpcPayload: {
            p_item_name: addItemName,
            p_item_name_th: addItemNameTh || null,
            p_item_sku: addSku || null,
            p_category: null,
            p_barcode: addBarcode || null,
            p_location_id: addLocationId || null,
            p_initial_quantity: parseFloat(addInitialQty || "0"),
            p_unit_id: addUnitId || null,
            p_min_quantity: parseFloat(addMin || "0"),
            p_reorder_point: parseFloat(addReorder || "0"),
            p_max_quantity: parseFloat(addMax || "0"),
            p_unit_cost: addUnitCost ? parseFloat(addUnitCost) : null,
            p_supplier_id: addSupplierId || null,
            p_warehouse_id: selectedWarehouse || null,
          },
          categoryId: addCategoryId || null,
          locationId: addLocationId || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add item");

      toast.success("เพิ่มสินค้าในคลังสำเร็จ");
      setShowAddModal(false);
      resetAddForm();
      fetchData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to add item";
      toast.error(message);
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitName.trim()) {
      toast.error("กรุณาใส่ชื่อหน่วย");
      return;
    }

    try {
      // Generate code from name (e.g., "kilogram" -> "kg")
      const code = unitAbbr?.trim() || unitName.trim().substring(0, 3).toUpperCase();

      const response = await fetch("/api/admin/stock/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code,
          name: unitName.trim(),
          name_th: unitNameTh?.trim() || null,
          abbreviation: unitAbbr?.trim() || null,
          sort_order: units.length + 1,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create unit");

      if (payload.unit) {
        const newUnit = payload.unit;
        setUnits([...units, {
          id: newUnit.id,
          name: newUnit.name,
          name_th: newUnit.name_th,
          abbreviation: newUnit.abbreviation,
        }]);
      }

      toast.success("สร้างหน่วยใหม่สำเร็จ");
      
      // Close modal and reset form
      setShowUnitModal(false);
      setUnitName("");
      setUnitNameTh("");
      setUnitAbbr("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create unit";
      console.error("Create unit error:", error);
      toast.error(message);
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      toast.error("กรุณาใส่ชื่อซัพพลายเออร์");
      return;
    }

    try {
      const response = await fetch("/api/admin/stock/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: supplierName,
          name_th: supplierNameTh || null,
          contact_person: supplierContact || null,
          email: supplierEmail || null,
          phone: supplierPhone || null,
          is_active: true,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create supplier");

      if (payload.supplier) {
        const newSupplier = payload.supplier;
        setSuppliers([...suppliers, {
          id: newSupplier.id,
          name: newSupplier.name,
          name_th: newSupplier.name_th,
          contact_person: newSupplier.contact_person,
          email: newSupplier.email,
          phone: newSupplier.phone,
        }]);
      }

      toast.success("เพิ่มซัพพลายเออร์สำเร็จ");
      
      // Close modal and reset form
      setShowSupplierModal(false);
      setSupplierName("");
      setSupplierNameTh("");
      setSupplierContact("");
      setSupplierEmail("");
      setSupplierPhone("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create supplier";
      console.error("Create supplier error:", error);
      toast.error(message);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryCode.trim() || !categoryName.trim()) {
      toast.error("กรุณาใส่รหัสและชื่อหมวดหมู่");
      return;
    }

    try {
      const response = await fetch("/api/admin/stock/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: categoryCode,
          name: categoryName,
          name_th: categoryNameTh || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create category");

      const newCategory: Category = {
        id: payload.id,
        code: categoryCode,
        name: categoryName,
        name_th: categoryNameTh || null,
      };
      setCategories([...categories, newCategory]);

      toast.success("สร้างหมวดหมู่สำเร็จ");
      setShowCategoryModal(false);
      setCategoryCode("");
      setCategoryName("");
      setCategoryNameTh("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create category";
      console.error("Create category error:", error);
      toast.error(message);
    }
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationCode.trim() || !locationName.trim()) {
      toast.error("กรุณาใส่รหัสและชื่อสถานที่เก็บ");
      return;
    }

    try {
      const response = await fetch("/api/admin/stock/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: locationCode,
          name: locationName,
          name_th: locationNameTh || null,
          zone: locationZone || null,
          warehouse_id: selectedWarehouse || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create location");

      const newLocation: StorageLocation = {
        id: payload.id,
        code: locationCode,
        name: locationName,
        name_th: locationNameTh || null,
        zone: locationZone || undefined,
        warehouse_id: selectedWarehouse || null,
      };
      setLocations([...locations, newLocation]);

      toast.success("สร้างสถานที่เก็บสำเร็จ");
      setShowLocationModal(false);
      setLocationCode("");
      setLocationName("");
      setLocationNameTh("");
      setLocationZone("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create location";
      console.error("Create location error:", error);
      toast.error(message);
    }
  };

  const resetAddForm = () => {
    setAddItemName("");
    setAddItemNameTh("");
    setAddSku("");
    setAddCategoryId("");
    setAddBarcode("");
    setAddLocationId("");
    setAddInitialQty("0");
    setAddUnitId("");
    setAddMin("100");
    setAddReorder("200");
    setAddMax("1000");
    setAddUnitCost("");
    setAddSupplierId("");
    setAddBatchNumber("");
    setAddExpiryDate("");
  };

  const openAdjustModal = (stock: CentralStock) => {
    setSelectedStock(stock);
    setShowAdjustModal(true);
  };

  const openEditModal = (stock: CentralStock) => {
    setEditStock(stock);
    setShowEditModal(true);
  };

  const openDeleteModal = (stock: CentralStock) => {
    setSelectedStock(stock);
    setShowDeleteModal(true);
  };

  const handleEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStock) return;

    try {
      const response = await fetch(`/api/admin/stock/items/${editStock.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            item_name: editStock.item_name,
            item_name_th: editStock.item_name_th,
            item_sku: editStock.item_sku,
            category_id: editStock.category_id,
            location_id: editStock.location_id,
            barcode: editStock.barcode,
            minimum_quantity: editStock.minimum_quantity,
            reorder_point: editStock.reorder_point,
            maximum_quantity: editStock.maximum_quantity,
            unit_cost: editStock.unit_cost,
            unit_id: editStock.unit_id,
          }),
        }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update item");

      toast.success("แก้ไขข้อมูลสำเร็จ");
      setShowEditModal(false);
      setEditStock(null);
      fetchData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update item";
      toast.error(message);
    }
  };

  const handleDeleteItem = async () => {
    if (!selectedStock) return;

    try {
      const response = await fetch(`/api/admin/stock/items/${selectedStock.id}`, {
        method: "DELETE",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete item");

      toast.success("ลบสินค้าสำเร็จ");
      setShowDeleteModal(false);
      setSelectedStock(null);
      fetchData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete item";
      toast.error(message);
    }
  };

  const openMovementsModal = async (stock: CentralStock) => {
    setSelectedStock(stock);
    setShowMovementsModal(true);
    await fetchMovements(stock.id);
  };

  const getItemName = (stock: CentralStock) => {
    return stock.item_name || stock.item_name_th || stock.master_products?.name_th || stock.master_products?.name || "Unnamed";
  };

  const handleExportCSV = () => {
    const headers = ["Name", "SKU", "Category", "Barcode", "Quantity", "Unit", "Min", "Max", "Cost", "Location", "Batch", "Expiry"];
    const rows = filteredStocks.map(s => [
      getItemName(s),
      s.item_sku || s.master_products?.sku || "",
      s.category || "",
      s.barcode || "",
      s.quantity_in_stock,
      s.measurement_units?.abbreviation || "",
      s.minimum_quantity,
      s.maximum_quantity,
      s.unit_cost || "",
      s.location || "",
      s.batch_number || "",
      s.expiry_date || "",
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `central-stock-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    toast.success("Exported to CSV");
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredStocks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredStocks.map(s => s.id));
    }
  };

  const handleSort = (column: typeof sortColumn) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const stats = {
    total: stocks.length,
    outOfStock: stocks.filter((s) => s.is_out_of_stock).length,
    lowStock: stocks.filter((s) => s.is_low_stock && !s.is_out_of_stock).length,
    overstocked: stocks.filter((s) => s.is_overstocked).length,
    totalValue: stocks.reduce((sum, s) => sum + (s.unit_cost || 0) * s.quantity_in_stock, 0),
  };

  // Filter and sort stocks
  const filteredStocks = stocks
    .filter(s => {
      // Search filter
      if (searchQuery && !`${s.item_name || ''} ${s.item_sku || ''} ${s.barcode || ''}`.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      // Category filter
      if (categoryFilter !== "all" && s.category_id !== categoryFilter) {
        return false;
      }
      // Location filter
      if (locationFilter !== "all" && s.location_id !== locationFilter) {
        return false;
      }
      // Status filter
      if (stockStatus === "low" && !s.is_low_stock) return false;
      if (stockStatus === "out" && !s.is_out_of_stock) return false;
      if (stockStatus === "normal" && (s.is_low_stock || s.is_out_of_stock)) return false;
      if (stockStatus === "overstocked" && !s.is_overstocked) return false;
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (sortColumn) {
        case "name":
          comparison = `${a.item_name || ''}`.localeCompare(`${b.item_name || ''}`);
          break;
        case "sku":
          comparison = `${a.item_sku || ''}`.localeCompare(`${b.item_sku || ''}`);
          break;
        case "category":
          const catA = categories.find(c => c.id === a.category_id)?.name || '';
          const catB = categories.find(c => c.id === b.category_id)?.name || '';
          comparison = catA.localeCompare(catB);
          break;
        case "quantity":
          comparison = a.quantity_in_stock - b.quantity_in_stock;
          break;
        case "cost":
          comparison = (a.unit_cost || 0) - (b.unit_cost || 0);
          break;
        case "status":
          if (a.is_out_of_stock !== b.is_out_of_stock) comparison = a.is_out_of_stock ? -1 : 1;
          else if (a.is_low_stock !== b.is_low_stock) comparison = a.is_low_stock ? -1 : 1;
          else comparison = 0;
          break;
        case "date":
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

  // Paginate filtered stocks - BEFORE loading check
  const paginatedStocks = useMemo(() => {
    const start = (pageNum - 1) * pageSize;
    const end = start + pageSize;
    return filteredStocks.slice(start, end);
  }, [filteredStocks, pageNum, pageSize]);

  const totalPages = Math.ceil(filteredStocks.length / pageSize);

  if (loading) {
    return (
      <main className="p-4 md:p-6 max-w-[1600px] mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-32 bg-gray-200 rounded-xl"></div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-24 bg-gray-200 rounded-xl"></div>
            ))}
          </div>
          <div className="h-96 bg-gray-200 rounded-xl"></div>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 md:p-6 max-w-[1600px] mx-auto">
      <div className="space-y-6">
        {/* Header */}
        <header className="glass-card p-4 md:p-6 rounded-2xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-3">
                <IconPackage className="text-ocean-primary" size={32} />
                {selectedWarehouse ? (warehouses.find(w => w.id === selectedWarehouse)?.name || 'Stock') : 'Stock Management'}
              </h1>
              <p className="text-slate-500 mt-1 text-sm">ระบบคลังสินค้าส่วนกลาง - จัดการสต็อกอย่างมืออาชีพ</p>
            </div>
            <div className="flex flex-wrap gap-2 md:gap-3 items-center">
              <select
                value={selectedWarehouse || ''}
                onChange={(e) => handleWarehouseChange(e.target.value || null)}
                className="px-3 py-2 border rounded bg-white text-sm font-semibold"
              >
                <option value="">All Warehouses</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name} {w.warehouse_type === 'CENTRAL' ? '(Central)' : ''}</option>
                ))}
              </select>

              <Link
                href="/admin/stock-requests"
                className="btn-secondary py-2 px-4 flex items-center gap-2"
              >
                <IconArrowsExchange size={20} />
                Requests
              </Link>
              <button onClick={handleExportCSV} className="btn-secondary py-2 px-4 flex items-center gap-2">
                <IconDownload size={20} />
                Export
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-primary py-2 px-4 flex items-center gap-2"
              >
                <IconPlus size={20} />
                Add Item
              </button>
            </div>
          </div>
        </header>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="glass-card p-4 rounded-xl">
            <div className="text-2xl font-bold text-slate-900">{stats.total}</div>
            <div className="text-sm text-slate-600">Total Items</div>
          </div>
          <div className="glass-card p-4 rounded-xl border-l-4 border-red-500">
            <div className="text-2xl font-bold text-red-700">{stats.outOfStock}</div>
            <div className="text-sm text-red-600">Out of Stock</div>
          </div>
          <div className="glass-card p-4 rounded-xl border-l-4 border-yellow-500">
            <div className="text-2xl font-bold text-yellow-700">{stats.lowStock}</div>
            <div className="text-sm text-yellow-600">Low Stock</div>
          </div>
          <div className="glass-card p-4 rounded-xl border-l-4 border-purple-500">
            <div className="text-2xl font-bold text-purple-700">{stats.overstocked}</div>
            <div className="text-sm text-purple-600">Overstocked</div>
          </div>
          <div className="glass-card p-4 rounded-xl border-l-4 border-green-500">
            <div className="text-2xl font-bold text-green-700">฿{stats.totalValue.toLocaleString()}</div>
            <div className="text-sm text-green-600">Total Value</div>
          </div>
        </div>

        {/* Search & Quick Actions */}
        <div className="glass-card p-4 rounded-xl flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[300px]">
            <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="🔍 Search by name, SKU, or barcode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field pl-10 w-full"
            />
          </div>
          <button onClick={fetchData} className="btn-secondary px-4 py-2" title="Refresh">
            <IconRefresh size={20} />
          </button>
          <button
            onClick={() => setShowCategoryModal(true)}
            className="btn-secondary px-4 py-2 text-sm"
            title="Add Category"
          >
            <IconPlus size={18} className="inline mr-1" /> Category
          </button>
          <button
            onClick={() => setShowLocationModal(true)}
            className="btn-secondary px-4 py-2 text-sm"
            title="Add Location"
          >
            <IconPlus size={18} className="inline mr-1" /> Location
          </button>
          <div className="text-xs text-slate-600 whitespace-nowrap ml-auto">
            <strong>{filteredStocks.length}</strong> / {stocks.length} items
          </div>
        </div>

        {/* Stock Table */}
        <div className="glass-card rounded-2xl overflow-hidden">
          {(searchQuery || categoryFilter !== "all" || locationFilter !== "all" || stockStatus !== "all") && (
            <div className="bg-ocean-primary/10 border-b border-ocean-primary/20 px-4 py-2 text-sm text-ocean-primary flex items-center gap-2">
              <div className="animate-spin">⏳</div>
              Filtering... ({filteredStocks.length} results)
            </div>
          )}
          {/* Mobile cards */}
          <div className="sm:hidden p-4 space-y-4">
            {paginatedStocks.length === 0 ? (
              <div className="px-4 py-12 text-center text-slate-500">
                <IconPackage size={48} className="mx-auto mb-3 text-slate-300" />
                <p className="text-base font-medium">No items found</p>
                <p className="text-xs mt-1">Try adjusting your filters or add new items</p>
              </div>
            ) : (
              paginatedStocks.map((stock) => {
                const itemName = getItemName(stock);
                const unit = stock.measurement_units?.abbreviation || stock.measurement_units?.name || "unit";
                const isExpiring = stock.expiry_date && new Date(stock.expiry_date) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                const categoryName = stock.category_id ? categories.find(c => c.id === stock.category_id)?.name || '-' : '-';
                const locationName = stock.location_id ? locations.find(l => l.id === stock.location_id)?.name || '-' : '-';

                return (
                  <div key={stock.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <input type="checkbox" checked={selectedIds.includes(stock.id)} onChange={() => toggleSelect(stock.id)} className="mt-1 rounded" />
                        <div>
                          <div className="font-semibold text-slate-900">{itemName}</div>
                          <div className="text-xs text-slate-500">SKU: {stock.item_sku || stock.master_products?.sku || "-"}</div>
                          {stock.barcode && <div className="text-xs text-slate-500">Barcode: {stock.barcode}</div>}
                        </div>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-[10px] font-medium ${stock.is_out_of_stock
                        ? "bg-red-100 text-red-700"
                        : stock.is_low_stock
                          ? "bg-yellow-100 text-yellow-700"
                          : stock.is_overstocked
                            ? "bg-purple-100 text-purple-700"
                            : "bg-green-100 text-green-700"
                        }`}>
                        {stock.is_out_of_stock ? "Out" : stock.is_low_stock ? "Low" : stock.is_overstocked ? "Over" : "OK"}
                      </span>
                    </div>

                    {isExpiring && (
                      <div className="mt-2 text-xs text-orange-600 flex items-center gap-1">
                        <IconAlertTriangle size={12} />
                        Expires: {new Date(stock.expiry_date!).toLocaleDateString()}
                      </div>
                    )}

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div><span className="font-medium">Category:</span> {categoryName}</div>
                      <div><span className="font-medium">Location:</span> {locationName}</div>
                      <div><span className="font-medium">Qty:</span> {stock.quantity_in_stock} {unit}</div>
                      <div><span className="font-medium">Cost:</span> {stock.unit_cost ? `฿${stock.unit_cost}` : "-"}</div>
                    </div>

                    {stock.unit_cost && (
                      <div className="mt-2 text-xs text-slate-500">
                        Total: ฿{(stock.unit_cost * stock.quantity_in_stock).toLocaleString()}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        onClick={() => openEditModal(stock)}
                        className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => openAdjustModal(stock)}
                        className="px-3 py-2 rounded-lg bg-ocean-primary/10 text-ocean-primary text-xs font-semibold"
                      >
                        Adjust
                      </button>
                      <button
                        onClick={() => openMovementsModal(stock)}
                        className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        History
                      </button>
                      <button
                        onClick={() => openDeleteModal(stock)}
                        className="px-3 py-2 rounded-lg bg-rose-50 text-rose-600 text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop table */}
          <div className="overflow-x-auto hidden sm:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input type="checkbox" checked={selectedIds.length === filteredStocks.length && filteredStocks.length > 0} onChange={toggleSelectAll} className="rounded" disabled={filteredStocks.length === 0} />
                  </th>
                    {/* Item Name - Sortable */}
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">
                      <button
                        onClick={() => handleSort("name")}
                        className="flex items-center gap-2 hover:text-ocean-primary transition-colors group w-full"
                      >
                        <span>Item</span>
                        <div className="flex flex-col">
                          <IconChevronUp size={12} className={sortColumn === "name" && sortDirection === "asc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} />
                          <IconChevronDown size={12} className={sortColumn === "name" && sortDirection === "desc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} style={{marginTop: -4}} />
                        </div>
                      </button>
                    </th>
                    {/* SKU - Sortable */}
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">
                      <button
                        onClick={() => handleSort("sku")}
                        className="flex items-center gap-2 hover:text-ocean-primary transition-colors group w-full"
                      >
                        <span>SKU/Barcode</span>
                        <div className="flex flex-col">
                          <IconChevronUp size={12} className={sortColumn === "sku" && sortDirection === "asc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} />
                          <IconChevronDown size={12} className={sortColumn === "sku" && sortDirection === "desc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} style={{marginTop: -4}} />
                        </div>
                      </button>
                    </th>
                    {/* Category - Sortable & Filterable */}
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase relative">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleSort("category")}
                          className="flex items-center gap-2 hover:text-ocean-primary transition-colors group"
                        >
                          <span>Category</span>
                          <div className="flex flex-col">
                            <IconChevronUp size={12} className={sortColumn === "category" && sortDirection === "asc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} />
                            <IconChevronDown size={12} className={sortColumn === "category" && sortDirection === "desc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} style={{marginTop: -4}} />
                          </div>
                        </button>
                        <button
                          onClick={() => setShowCategoryFilterMenu(!showCategoryFilterMenu)}
                          className="p-1 hover:bg-slate-200 rounded"
                          title="Filter by category"
                          data-category-filter
                        >
                          <IconFilter size={14} className={categoryFilter !== "all" ? "text-ocean-primary" : "text-slate-400"} />
                        </button>
                        {showCategoryFilterMenu && (
                          <div className="fixed bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] min-w-[180px]" style={{
                            top: (document.querySelector('[data-category-filter]')?.getBoundingClientRect().bottom || 0) + window.scrollY,
                            left: (document.querySelector('[data-category-filter]')?.getBoundingClientRect().left || 0) + window.scrollX,
                          }}>
                            <button
                              onClick={() => { setCategoryFilter("all"); setShowCategoryFilterMenu(false); }}
                              className="w-full px-4 py-2 text-left hover:bg-slate-50 text-xs"
                            >
                              All Categories
                            </button>
                            {categories.map(cat => (
                              <button
                                key={cat.id}
                                onClick={() => { setCategoryFilter(cat.id); setShowCategoryFilterMenu(false); }}
                                className={`w-full px-4 py-2 text-left hover:bg-slate-50 text-xs ${categoryFilter === cat.id ? 'bg-ocean-primary/10 text-ocean-primary font-medium' : ''}`}
                              >
                                {cat.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </th>
                    {/* Quantity - Sortable */}
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase">
                      <button
                        onClick={() => handleSort("quantity")}
                        className="flex items-center gap-2 hover:text-ocean-primary transition-colors group w-full justify-end"
                      >
                        <span>In Stock</span>
                        <div className="flex flex-col">
                          <IconChevronUp size={12} className={sortColumn === "quantity" && sortDirection === "asc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} />
                          <IconChevronDown size={12} className={sortColumn === "quantity" && sortDirection === "desc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} style={{marginTop: -4}} />
                        </div>
                      </button>
                    </th>
                    {/* Location - Filterable */}
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase relative">
                      <div className="flex items-center gap-2">
                        <span>Location</span>
                        <button
                          onClick={() => setShowLocationFilterMenu(!showLocationFilterMenu)}
                          className="p-1 hover:bg-slate-200 rounded"
                          title="Filter by location"
                          data-location-filter
                        >
                          <IconFilter size={14} className={locationFilter !== "all" ? "text-ocean-primary" : "text-slate-400"} />
                        </button>
                        {showLocationFilterMenu && (
                          <div className="fixed bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] min-w-[180px]" style={{
                            top: (document.querySelector('[data-location-filter]')?.getBoundingClientRect().bottom || 0) + window.scrollY,
                            left: (document.querySelector('[data-location-filter]')?.getBoundingClientRect().left || 0) + window.scrollX,
                          }}>
                            <button
                              onClick={() => { setLocationFilter("all"); setShowLocationFilterMenu(false); }}
                              className="w-full px-4 py-2 text-left hover:bg-slate-50 text-xs"
                            >
                              All Locations
                            </button>
                            {locations.map(loc => (
                              <button
                                key={loc.id}
                                onClick={() => { setLocationFilter(loc.id); setShowLocationFilterMenu(false); }}
                                className={`w-full px-4 py-2 text-left hover:bg-slate-50 text-xs ${locationFilter === loc.id ? 'bg-ocean-primary/10 text-ocean-primary font-medium' : ''}`}
                              >
                                {loc.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </th>
                    {/* Cost - Sortable */}
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase">
                      <button
                        onClick={() => handleSort("cost")}
                        className="flex items-center gap-2 hover:text-ocean-primary transition-colors group w-full justify-end"
                      >
                        <span>Cost</span>
                        <div className="flex flex-col">
                          <IconChevronUp size={12} className={sortColumn === "cost" && sortDirection === "asc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} />
                          <IconChevronDown size={12} className={sortColumn === "cost" && sortDirection === "desc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} style={{marginTop: -4}} />
                        </div>
                      </button>
                    </th>
                    {/* Status - Sortable & Filterable */}
                    <th className="px-4 py-3 text-center text-xs font-semibold text-slate-700 uppercase relative">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleSort("status")}
                          className="flex items-center gap-2 hover:text-ocean-primary transition-colors group"
                        >
                          <span>Status</span>
                          <div className="flex flex-col">
                            <IconChevronUp size={12} className={sortColumn === "status" && sortDirection === "asc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} />
                            <IconChevronDown size={12} className={sortColumn === "status" && sortDirection === "desc" ? "text-ocean-primary" : "text-slate-300 group-hover:text-slate-400"} style={{marginTop: -4}} />
                          </div>
                        </button>
                        <button
                          onClick={() => setShowStatusFilterMenu(!showStatusFilterMenu)}
                          className="p-1 hover:bg-slate-200 rounded"
                          title="Filter by status"
                          data-status-filter
                        >
                          <IconFilter size={14} className={stockStatus !== "all" ? "text-ocean-primary" : "text-slate-400"} />
                        </button>
                        {showStatusFilterMenu && (
                          <div className="fixed bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] min-w-[160px]" style={{
                            top: (document.querySelector('[data-status-filter]')?.getBoundingClientRect().bottom || 0) + window.scrollY,
                            right: (window.innerWidth - (document.querySelector('[data-status-filter]')?.getBoundingClientRect().right || 0)),
                          }}>
                            <button
                              onClick={() => { setStockStatus("all"); setShowStatusFilterMenu(false); }}
                              className="w-full px-4 py-2 text-left hover:bg-slate-50 text-xs"
                            >
                              All Status
                            </button>
                            <button
                              onClick={() => { setStockStatus("out"); setShowStatusFilterMenu(false); }}
                              className={`w-full px-4 py-2 text-left hover:bg-slate-50 text-xs ${stockStatus === "out" ? 'bg-ocean-primary/10 text-ocean-primary font-medium' : ''}`}
                            >
                              Out of Stock
                            </button>
                            <button
                              onClick={() => { setStockStatus("low"); setShowStatusFilterMenu(false); }}
                              className={`w-full px-4 py-2 text-left hover:bg-slate-50 text-xs ${stockStatus === "low" ? 'bg-ocean-primary/10 text-ocean-primary font-medium' : ''}`}
                            >
                              Low Stock
                            </button>
                            <button
                              onClick={() => { setStockStatus("normal"); setShowStatusFilterMenu(false); }}
                              className={`w-full px-4 py-2 text-left hover:bg-slate-50 text-xs ${stockStatus === "normal" ? 'bg-ocean-primary/10 text-ocean-primary font-medium' : ''}`}
                            >
                              Normal
                            </button>
                            <button
                              onClick={() => { setStockStatus("overstocked"); setShowStatusFilterMenu(false); }}
                              className={`w-full px-4 py-2 text-left hover:bg-slate-50 text-xs ${stockStatus === "overstocked" ? 'bg-ocean-primary/10 text-ocean-primary font-medium' : ''}`}
                            >
                              Overstocked
                            </button>
                          </div>
                        )}
                      </div>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-slate-700 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedStocks.map((stock) => {
                    const itemName = getItemName(stock);
                    const unit = stock.measurement_units?.abbreviation || stock.measurement_units?.name || "unit";
                    const isExpiring = stock.expiry_date && new Date(stock.expiry_date) <= new Date(Date.now() + 30*24*60*60*1000);

                    return (
                      <tr key={stock.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3">
                          <input type="checkbox" checked={selectedIds.includes(stock.id)} onChange={() => toggleSelect(stock.id)} className="rounded" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{itemName}</div>
                          {stock.location && <div className="text-xs text-slate-500">📍 {stock.location}</div>}
                          {isExpiring && (
                            <div className="text-xs text-orange-600 flex items-center gap-1 mt-1">
                              <IconAlertTriangle size={12} />
                              Expires: {new Date(stock.expiry_date!).toLocaleDateString()}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs text-slate-600">{stock.item_sku || stock.master_products?.sku || "-"}</div>
                          {stock.barcode && <div className="text-xs text-slate-500">🔢 {stock.barcode}</div>}
                        </td>
                        <td className="px-4 py-3">
                          {stock.category_id && (
                            <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs">
                              {categories.find(c => c.id === stock.category_id)?.name || '-'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="font-bold text-slate-900">{stock.quantity_in_stock} {unit}</div>
                          {stock.batch_number && <div className="text-xs text-slate-500">Batch: {stock.batch_number}</div>}
                        </td>
                        <td className="px-4 py-3">
                          {stock.location_id && (
                            <div className="text-xs text-slate-600">
                              📍 {locations.find(l => l.id === stock.location_id)?.name || '-'}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {stock.unit_cost && (
                            <>
                              <div className="font-medium text-slate-900">฿{stock.unit_cost}</div>
                              <div className="text-xs text-slate-500">Total: ฿{(stock.unit_cost * stock.quantity_in_stock).toLocaleString()}</div>
                            </>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {stock.is_out_of_stock ? (
                            <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium">Out</span>
                          ) : stock.is_low_stock ? (
                            <span className="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-medium">Low</span>
                          ) : stock.is_overstocked ? (
                            <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">Over</span>
                          ) : (
                            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">OK</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => openEditModal(stock)}
                              className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Edit Item"
                            >
                              <IconEdit size={16} className="text-blue-600" />
                            </button>
                            <button
                              onClick={() => openAdjustModal(stock)}
                              className="p-2 hover:bg-ocean-primary/10 rounded-lg transition-colors"
                              title="Adjust Stock"
                            >
                              <IconArrowsExchange size={16} className="text-ocean-primary" />
                            </button>
                            <button
                              onClick={() => openMovementsModal(stock)}
                              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                              title="View History"
                            >
                              <IconFileText size={16} className="text-slate-600" />
                            </button>
                            <button
                              onClick={() => openDeleteModal(stock)}
                              className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Item"
                            >
                              <IconPlus size={16} className="text-red-600 rotate-45" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStocks.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                        <IconPackage size={64} className="mx-auto mb-4 text-slate-300" />
                        <p className="text-lg font-medium">No items found</p>
                        <p className="text-sm mt-2">Try adjusting your filters or add new items</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
        </div>

        {/* Pagination Controls */}
        {filteredStocks.length > pageSize && (
          <div className="glass-card p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-600">
              Page <strong>{pageNum}</strong> of <strong>{totalPages}</strong> | Showing <strong>{paginatedStocks.length}</strong> of <strong>{filteredStocks.length}</strong> items
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPageNum(1)}
                disabled={pageNum === 1}
                className="px-3 py-2 rounded border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100"
              >
                ← First
              </button>
              <button
                onClick={() => setPageNum(p => Math.max(1, p - 1))}
                disabled={pageNum === 1}
                className="px-3 py-2 rounded border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100"
              >
                ← Prev
              </button>
              <div className="flex items-center gap-2">
                {[...Array(Math.min(5, totalPages))].map((_, i) => {
                  const page = Math.max(1, Math.min(totalPages - 4, pageNum - 2)) + i;
                  return (
                    <button
                      key={page}
                      onClick={() => setPageNum(page)}
                      className={`px-3 py-2 rounded ${page === pageNum ? 'bg-ocean-primary text-white' : 'border hover:bg-slate-100'}`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setPageNum(p => Math.min(totalPages, p + 1))}
                disabled={pageNum === totalPages}
                className="px-3 py-2 rounded border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100"
              >
                Next →
              </button>
              <button
                onClick={() => setPageNum(totalPages)}
                disabled={pageNum === totalPages}
                className="px-3 py-2 rounded border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100"
              >
                Last →
              </button>
            </div>
          </div>
        )}

        {/* Bulk Actions */}
        {selectedIds.length > 0 && (
          <div className="glass-card p-4 rounded-xl flex items-center gap-4">
            <span className="text-sm text-slate-700 font-medium">{selectedIds.length} items selected</span>
            <button className="btn-secondary text-sm py-2 px-4">Bulk Edit</button>
            <button className="btn-secondary text-sm py-2 px-4 text-red-600">Delete Selected</button>
          </div>
        )}

        {/* Add Item Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 z-50 overflow-y-auto">
            <div className="glass-card bg-white rounded-t-2xl md:rounded-2xl max-w-2xl w-full p-4 md:p-6 my-auto max-h-[95vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4 md:mb-6 sticky top-0 bg-white -m-4 md:-m-6 p-4 md:p-6 md:mb-4">
                <h2 className="text-lg md:text-xl font-bold text-slate-900">เพิ่มสินค้า {selectedWarehouse ? (warehouses.find(w => w.id === selectedWarehouse)?.name || 'Stock') : ''}</h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-xl"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddCustomItem} className="space-y-3 md:space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Item Name (EN) *</label>
                    <input type="text" value={addItemName} onChange={(e) => setAddItemName(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" required placeholder="Enter item name" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Item Name (TH)</label>
                    <input type="text" value={addItemNameTh} onChange={(e) => setAddItemNameTh(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="ชื่อสินค้า" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">SKU</label>
                    <input type="text" value={addSku} onChange={(e) => setAddSku(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="Product SKU" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Barcode</label>
                    <input type="text" value={addBarcode} onChange={(e) => setAddBarcode(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="Barcode number" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2 flex items-center gap-1 flex-wrap">
                      Category
                      <button type="button" onClick={() => { setShowCategoryModal(true); setShowAddModal(false); }} className="text-xs text-white bg-ocean-primary hover:bg-ocean-primary/90 px-1.5 py-0.5 rounded">+ New</button>
                    </label>
                    <select value={addCategoryId} onChange={(e) => setAddCategoryId(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm">
                      <option value="">Select category...</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2 flex items-center gap-1 flex-wrap">
                      Location
                      <button type="button" onClick={() => { setShowLocationModal(true); setShowAddModal(false); }} className="text-xs text-white bg-ocean-primary hover:bg-ocean-primary/90 px-1.5 py-0.5 rounded">+ New</button>
                    </label>
                    <select value={addLocationId} onChange={(e) => setAddLocationId(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm">
                      <option value="">Select location...</option>
                      {locations.map(loc => (
                        <option key={loc.id} value={loc.id}>{loc.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Qty</label>
                    <input type="number" step="0.01" value={addInitialQty} onChange={(e) => setAddInitialQty(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="0" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2 flex items-center gap-1 flex-wrap">
                      Unit
                      <button type="button" onClick={() => { setShowUnitModal(true); setShowAddModal(false); }} className="text-xs text-white bg-ocean-primary hover:bg-ocean-primary/90 px-1 py-0.5 rounded">+ New</button>
                    </label>
                    <select value={addUnitId} onChange={(e) => setAddUnitId(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm">
                      <option value="">Select...</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name_th || u.name} {u.abbreviation ? `(${u.abbreviation})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Cost (฿)</label>
                    <input type="number" step="0.01" value={addUnitCost} onChange={(e) => setAddUnitCost(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="0.00" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2 flex items-center gap-1 flex-wrap">
                      Supplier
                      <button type="button" onClick={() => { setShowSupplierModal(true); setShowAddModal(false); }} className="text-xs text-white bg-ocean-primary hover:bg-ocean-primary/90 px-1 py-0.5 rounded">+ New</button>
                    </label>
                    <select value={addSupplierId} onChange={(e) => setAddSupplierId(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm">
                      <option value="">Select...</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>{s.name_th || s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 md:gap-4">
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Min</label>
                    <input type="number" step="0.01" value={addMin} onChange={(e) => setAddMin(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="100" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Reorder</label>
                    <input type="number" step="0.01" value={addReorder} onChange={(e) => setAddReorder(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="200" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Max</label>
                    <input type="number" step="0.01" value={addMax} onChange={(e) => setAddMax(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="1000" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 md:gap-4">
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Batch #</label>
                    <input type="text" value={addBatchNumber} onChange={(e) => setAddBatchNumber(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" placeholder="Optional" />
                  </div>
                  <div>
                    <label className="block text-xs md:text-sm font-semibold text-slate-900 mb-1 md:mb-2">Expiry</label>
                    <input type="date" value={addExpiryDate} onChange={(e) => setAddExpiryDate(e.target.value)} className="w-full px-3 md:px-4 py-2 md:py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm" />
                  </div>
                </div>

                <div className="flex gap-2 md:gap-3 pt-4 md:pt-6 border-t border-slate-200 sticky bottom-0 bg-white -m-4 md:-m-6 p-4 md:p-6">
                  <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 py-2 md:py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-colors text-sm">Cancel</button>
                  <button type="submit" className="flex-1 py-2 md:py-3 px-4 bg-ocean-primary hover:bg-ocean-primary/90 text-white font-semibold rounded-lg transition-colors text-sm">Add to Stock</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Unit Creation Modal */}
        {showUnitModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
            <div className="glass-card bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-slate-900">Create Measurement Unit</h2>
                <button onClick={() => setShowUnitModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>
              <form onSubmit={handleCreateUnit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Unit Name (EN) *</label>
                  <input type="text" value={unitName} onChange={(e) => setUnitName(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" required placeholder="e.g., Kilogram" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Unit Name (TH)</label>
                  <input type="text" value={unitNameTh} onChange={(e) => setUnitNameTh(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" placeholder="e.g., กิโลกรัม" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Abbreviation</label>
                  <input type="text" value={unitAbbr} onChange={(e) => setUnitAbbr(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" placeholder="e.g., kg" />
                </div>
                <div className="flex gap-3 pt-2 border-t border-slate-200">
                  <button type="button" onClick={() => setShowUnitModal(false)} className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-colors">Cancel</button>
                  <button type="submit" className="flex-1 py-3 px-4 bg-ocean-primary hover:bg-ocean-primary/90 text-white font-semibold rounded-lg transition-colors">Create Unit</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Supplier Creation Modal */}
        {showSupplierModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
            <div className="glass-card bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-slate-900">Add Supplier</h2>
                <button onClick={() => setShowSupplierModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>
              <form onSubmit={handleCreateSupplier} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Supplier Name (EN) *</label>
                  <input type="text" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" required placeholder="Company name" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Supplier Name (TH)</label>
                  <input type="text" value={supplierNameTh} onChange={(e) => setSupplierNameTh(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" placeholder="ชื่อบริษัท" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Contact Person</label>
                  <input type="text" value={supplierContact} onChange={(e) => setSupplierContact(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" placeholder="Contact name" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Email</label>
                  <input type="email" value={supplierEmail} onChange={(e) => setSupplierEmail(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" placeholder="email@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Phone</label>
                  <input type="tel" value={supplierPhone} onChange={(e) => setSupplierPhone(e.target.value)} className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none" placeholder="0XX-XXX-XXXX" />
                </div>
                <div className="flex gap-3 pt-2 border-t border-slate-200">
                  <button type="button" onClick={() => setShowSupplierModal(false)} className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-colors">Cancel</button>
                  <button type="submit" className="flex-1 py-3 px-4 bg-ocean-primary hover:bg-ocean-primary/90 text-white font-semibold rounded-lg transition-colors">Add Supplier</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Adjust Stock Modal */}
        {showAdjustModal && selectedStock && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-card bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900">Adjust Stock</h2>
                <button
                  onClick={() => {
                    setShowAdjustModal(false);
                    setSelectedStock(null);
                    setAdjustQuantity("0");
                    setAdjustNotes("");
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div className="mb-4 p-4 bg-slate-50 rounded-lg">
                <div className="font-medium text-slate-900">{getItemName(selectedStock)}</div>
                <div className="text-sm text-slate-600 mt-1">
                  Current: {selectedStock.quantity_in_stock} {selectedStock.measurement_units?.abbreviation || "unit"}
                </div>
              </div>

              <form onSubmit={handleAdjustStock} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Movement Type *</label>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="purchase">Purchase (ซื้อเข้า)</option>
                    <option value="adjustment">Adjustment (ปรับสต็อก)</option>
                    <option value="damage">Damage (เสียหาย)</option>
                    <option value="expired">Expired (หมดอายุ)</option>
                    <option value="return">Return to Supplier (คืนให้ซัพพลายเออร์)</option>
                    <option value="sample">Sample (ตัวอย่าง)</option>
                    <option value="other">Other (อื่นๆ)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Quantity Change *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={adjustQuantity}
                    onChange={(e) => setAdjustQuantity(e.target.value)}
                    className="input-field"
                    placeholder="e.g., 100 or -50"
                    required
                  />
                  <p className="text-xs text-slate-500 mt-1">ใช้ค่าบวกเพื่อเพิ่ม / ลบเพื่อลด</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                  <textarea
                    value={adjustNotes}
                    onChange={(e) => setAdjustNotes(e.target.value)}
                    className="input-field"
                    rows={3}
                    placeholder="Add any notes..."
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdjustModal(false);
                      setSelectedStock(null);
                      setAdjustQuantity("0");
                      setAdjustNotes("");
                    }}
                    className="flex-1 btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="flex-1 btn-primary">Update Stock</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Movements History Modal */}
        {showMovementsModal && selectedStock && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-card bg-white rounded-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900">Movement History</h2>
                <button
                  onClick={() => {
                    setShowMovementsModal(false);
                    setSelectedStock(null);
                    setMovements([]);
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div className="mb-4 p-4 bg-slate-50 rounded-lg">
                <div className="font-medium text-slate-900">{getItemName(selectedStock)}</div>
              </div>

              {movements.length === 0 ? (
                <p className="text-center text-slate-500 py-8">No movements recorded</p>
              ) : (
                <div className="space-y-3">
                  {movements.map((movement) => (
                    <div key={movement.id} className="flex items-start gap-4 p-4 bg-white border border-slate-200 rounded-lg">
                      <div className={`p-2 rounded-lg ${movement.quantity_change > 0 ? "bg-green-100" : "bg-red-100"}`}>
                        {movement.quantity_change > 0 ? (
                          <IconTrendingUp size={20} className="text-green-700" />
                        ) : (
                          <IconTrendingDown size={20} className="text-red-700" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`font-bold ${movement.quantity_change > 0 ? "text-green-700" : "text-red-700"}`}>
                            {movement.quantity_change > 0 ? "+" : ""}{movement.quantity_change}
                          </span>
                          <span className="text-xs px-2 py-1 bg-slate-100 text-slate-700 rounded">
                            {movement.movement_type.replace("_", " ").toUpperCase()}
                          </span>
                        </div>
                        {movement.notes && <p className="text-sm text-slate-600">{movement.notes}</p>}
                        {movement.stores && (
                          <p className="text-xs text-slate-500 mt-1">Store: {movement.stores.name}</p>
                        )}
                        <p className="text-xs text-slate-400 mt-1">{new Date(movement.created_at).toLocaleString("th-TH")}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium text-slate-900">After: {movement.quantity_after}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Category Modal */}
        {showCategoryModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <h2 className="text-2xl font-bold text-slate-900 mb-4">สร้างหมวดหมู่ใหม่</h2>
              <form onSubmit={handleCreateCategory} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">รหัสหมวดหมู่</label>
                  <input
                    type="text"
                    value={categoryCode}
                    onChange={(e) => setCategoryCode(e.target.value)}
                    className="input-field w-full"
                    placeholder="e.g., ELEC, FOOD"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อ (English)</label>
                  <input
                    type="text"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    className="input-field w-full"
                    placeholder="e.g., Electronics"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อ (ไทย)</label>
                  <input
                    type="text"
                    value={categoryNameTh}
                    onChange={(e) => setCategoryNameTh(e.target.value)}
                    className="input-field w-full"
                    placeholder="เช่น อิเล็กทรอนิกส์"
                  />
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="btn-primary flex-1">สร้าง</button>
                  <button
                    type="button"
                    onClick={() => setShowCategoryModal(false)}
                    className="btn-secondary flex-1"
                  >
                    ยกเลิก
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Location Modal */}
        {showLocationModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <h2 className="text-2xl font-bold text-slate-900 mb-4">สร้างสถานที่เก็บใหม่</h2>
              <form onSubmit={handleCreateLocation} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">รหัสสถานที่</label>
                  <input
                    type="text"
                    value={locationCode}
                    onChange={(e) => setLocationCode(e.target.value)}
                    className="input-field w-full"
                    placeholder="e.g., LOC-A1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อ (English)</label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="input-field w-full"
                    placeholder="e.g., Zone A - Shelf 1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อ (ไทย)</label>
                  <input
                    type="text"
                    value={locationNameTh}
                    onChange={(e) => setLocationNameTh(e.target.value)}
                    className="input-field w-full"
                    placeholder="เช่น เขต A - ชั้นที่ 1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">โซน</label>
                  <input
                    type="text"
                    value={locationZone}
                    onChange={(e) => setLocationZone(e.target.value)}
                    className="input-field w-full"
                    placeholder="e.g., A, B, Storage"
                  />
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="btn-primary flex-1">สร้าง</button>
                  <button
                    type="button"
                    onClick={() => setShowLocationModal(false)}
                    className="btn-secondary flex-1"
                  >
                    ยกเลิก
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Item Modal */}
        {showEditModal && editStock && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-card bg-white rounded-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900">แก้ไขรายละเอียดสินค้า</h2>
                <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>
              <form onSubmit={handleEditItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Item Name (EN) *</label>
                    <input
                      type="text"
                      value={editStock.item_name || ""}
                      onChange={(e) => setEditStock({ ...editStock, item_name: e.target.value })}
                      className="input-field w-full"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Item Name (TH)</label>
                    <input
                      type="text"
                      value={editStock.item_name_th || ""}
                      onChange={(e) => setEditStock({ ...editStock, item_name_th: e.target.value })}
                      className="input-field w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">SKU</label>
                    <input
                      type="text"
                      value={editStock.item_sku || ""}
                      onChange={(e) => setEditStock({ ...editStock, item_sku: e.target.value })}
                      className="input-field w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Barcode</label>
                    <input
                      type="text"
                      value={editStock.barcode || ""}
                      onChange={(e) => setEditStock({ ...editStock, barcode: e.target.value })}
                      className="input-field w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Category</label>
                    <select
                      value={editStock.category_id || ""}
                      onChange={(e) => setEditStock({ ...editStock, category_id: e.target.value })}
                      className="input-field w-full"
                    >
                      <option value="">Select category...</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Location</label>
                    <select
                      value={editStock.location_id || ""}
                      onChange={(e) => setEditStock({ ...editStock, location_id: e.target.value })}
                      className="input-field w-full"
                    >
                      <option value="">Select location...</option>
                      {locations.map(loc => (
                        <option key={loc.id} value={loc.id}>{loc.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Unit</label>
                    <select
                      value={editStock.unit_id || ""}
                      onChange={(e) => setEditStock({ ...editStock, unit_id: e.target.value })}
                      className="input-field w-full"
                    >
                      <option value="">Select unit...</option>
                      {units.map(u => (
                        <option key={u.id} value={u.id}>
                          {u.name_th || u.name} {u.abbreviation ? `(${u.abbreviation})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Unit Cost (฿)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editStock.unit_cost || ""}
                      onChange={(e) => setEditStock({ ...editStock, unit_cost: parseFloat(e.target.value) || null })}
                      className="input-field w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Minimum</label>
                    <input
                      type="number"
                      value={editStock.minimum_quantity}
                      onChange={(e) => setEditStock({ ...editStock, minimum_quantity: parseInt(e.target.value) || 0 })}
                      className="input-field w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Reorder Point</label>
                    <input
                      type="number"
                      value={editStock.reorder_point}
                      onChange={(e) => setEditStock({ ...editStock, reorder_point: parseInt(e.target.value) || 0 })}
                      className="input-field w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Maximum</label>
                    <input
                      type="number"
                      value={editStock.maximum_quantity}
                      onChange={(e) => setEditStock({ ...editStock, maximum_quantity: parseInt(e.target.value) || 0 })}
                      className="input-field w-full"
                    />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="btn-primary flex-1">บันทึก</button>
                  <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary flex-1">ยกเลิก</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteModal && selectedStock && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-card bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-red-700">ยืนยันการลบ</h2>
                <button onClick={() => setShowDeleteModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>
              <div className="mb-6">
                <p className="text-slate-700 mb-2">คุณแน่ใจหรือไม่ที่จะลบสินค้านี้?</p>
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-2">
                  <p className="font-semibold text-red-900">{getItemName(selectedStock)}</p>
                  <p className="text-sm text-red-700">SKU: {selectedStock.item_sku || "-"}</p>
                </div>
                <p className="text-sm text-red-600">⚠️ การลบนี้ไม่สามารถย้อนกลับได้</p>
              </div>
              <div className="flex gap-3">
                <button onClick={handleDeleteItem} className="btn-primary bg-red-600 hover:bg-red-700 flex-1">ลบ</button>
                <button onClick={() => setShowDeleteModal(false)} className="btn-secondary flex-1">ยกเลิก</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
