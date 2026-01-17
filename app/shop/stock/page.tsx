"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-08
///-----------------------------------------------------------------
import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import { IconHome, IconPlus, IconMinus, IconPackage, IconLayoutGrid, IconClock, IconSend, IconCheck, IconBox } from "@tabler/icons-react";

interface Store {
  id: string;
  name: string;
  code: string;
}

interface CentralStock {
  id: string;
  item_name: string;
  item_sku: string;
  barcode: string | null;
  quantity_in_stock: number;
  unit_cost: number;
  category_id: string | null;
  location_id: string | null;
  product_id: string | null;
  master_products?: {
    id: string;
    name: string;
    name_th: string | null;
    sku: string | null;
  } | null;
  product_categories?: {
    name: string;
    name_th: string | null;
  } | null;
  storage_locations?: {
    name: string;
    name_th: string | null;
  } | null;
}

interface Product {
  id: string;
  name: string;
  name_th: string | null;
  sku: string | null;
}

interface ProductStock {
  id: string;
  store_id: string;
  product_id: string;
  quantity_in_stock: number;
  min_stock_level: number;
  max_stock_level: number;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  unit_cost: number;
  notes: string | null;
  master_products: Product;
}

interface StockMovement {
  id: string;
  movement_type: string;
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  notes: string | null;
  created_at: string;
  product_stock_id: string;
}

interface StockRequest {
  id: string;
  store_id: string;
  product_id: string;
  requested_quantity: number;
  approved_quantity: number | null;
  received_quantity: number | null;
  status: "pending" | "approved" | "rejected" | "in_transit" | "delivered" | "cancelled";
  request_notes: string | null;
  admin_notes: string | null;
  requested_at: string;
  approved_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  rejected_reason: string | null;
  tracking_number: string | null;
  master_products?: {
    id: string;
    name: string;
    name_th: string | null;
    sku: string | null;
  };
}

type TabType = "overview" | "add-stock" | "remove-stock" | "requests" | "pending-delivery" | "history";

function ShopStockContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams?.get("storeId") || searchParams?.get("id") || null;

  const [store, setStore] = useState<Store | null>(null);
  const [stocks, setStocks] = useState<ProductStock[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [requests, setRequests] = useState<StockRequest[]>([]);
  const [centralStocks, setCentralStocks] = useState<CentralStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("overview");

  // Form states
  const [selectedStockId, setSelectedStockId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [movementType, setMovementType] = useState("purchase");
  
  // Request form states
  const [requestProductId, setRequestProductId] = useState("");
  const [requestQuantity, setRequestQuantity] = useState("");
  const [requestNotes, setRequestNotes] = useState("");

  const fetchData = useCallback(async (id: string) => {
    setLoading(true);

    try {
      const response = await fetch(`/api/store/stock?storeId=${id}`);
      const payload = await response.json();

      if (!response.ok) {
        toast.error(payload.error || "Failed to load stock data");
        return;
      }

      setStore(payload.store || null);
      setStocks(payload.stocks || []);
      setRequests(payload.requests || []);
      setCentralStocks(payload.centralStocks || []);
      setMovements(payload.movements || []);
    } catch (error: any) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load stock data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (storeId) {
      fetchData(storeId);
    } else {
      setLoading(false);
    }
  }, [storeId, fetchData]);

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStockId || !quantity || parseFloat(quantity) <= 0) {
      toast.error("Please select a product and enter a valid quantity");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/store/stock/movement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          productStockId: selectedStockId,
          quantityChange: parseInt(quantity),
          movementType,
          notes: notes || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add stock");

      toast.success(`Added ${quantity} units to stock`);
      setSelectedStockId("");
      setQuantity("");
      setNotes("");
      if (storeId) await fetchData(storeId);
    } catch (error: any) {
      console.error("Error adding stock:", error);
      toast.error(error.message || "Failed to add stock");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStockId || !quantity || parseFloat(quantity) <= 0) {
      toast.error("Please select a product and enter a valid quantity");
      return;
    }

    const selectedStock = stocks.find((s) => s.id === selectedStockId);
    if (selectedStock && selectedStock.quantity_in_stock < parseInt(quantity)) {
      toast.error(
        `Insufficient stock. Available: ${selectedStock.quantity_in_stock} units`
      );
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/store/stock/movement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          productStockId: selectedStockId,
          quantityChange: -parseInt(quantity),
          movementType,
          notes: notes || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to remove stock");

      toast.success(`Removed ${quantity} units from stock`);
      setSelectedStockId("");
      setQuantity("");
      setNotes("");
      setMovementType("adjustment");
      if (storeId) await fetchData(storeId);
    } catch (error: any) {
      console.error("Error removing stock:", error);
      toast.error(error.message || "Failed to remove stock");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId || !requestProductId || !requestQuantity || parseInt(requestQuantity) <= 0) {
      toast.error("Please fill all required fields");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/store/stock/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          productId: requestProductId,
          requestedQuantity: parseInt(requestQuantity),
          requestNotes: requestNotes || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create request");

      toast.success("Stock request submitted successfully");
      setRequestProductId("");
      setRequestQuantity("");
      setRequestNotes("");
      await fetchData(storeId);
    } catch (error: any) {
      console.error("Error creating request:", error);
      toast.error(error.message || "Failed to create request");
    } finally {
      setSaving(false);
    }
  };

  const handleReceiveStock = async (requestId: string, approvedQuantity: number) => {
    if (!storeId) return;

    setSaving(true);

    try {
      const response = await fetch("/api/store/stock/receive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          requestId,
          receivedQuantity: approvedQuantity,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to receive stock");

      toast.success("Stock received and added to inventory");
      await fetchData(storeId);
    } catch (error: any) {
      console.error("Error receiving stock:", error);
      toast.error(error.message || "Failed to receive stock");
    } finally {
      setSaving(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "pending");
  const inTransitRequests = requests.filter((r) => r.status === "in_transit" || r.status === "approved");
  const lowStockItems = stocks.filter((s) => s.is_low_stock && !s.is_out_of_stock);
  const outOfStockItems = stocks.filter((s) => s.is_out_of_stock);
  const storeProductIds = new Set(stocks.map((s) => s.product_id));
  const centralItemsForStore = centralStocks.filter((item) => item.product_id && storeProductIds.has(item.product_id));

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-ocean p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-white/20 rounded w-48 mb-6"></div>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-white/20 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="min-h-screen bg-gradient-ocean flex items-center justify-center p-6">
        <div className="text-center ocean-card p-8 max-w-md">
          <div className="text-6xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-neutral-900 mb-2">Store Not Found</h1>
          <p className="text-neutral-600 mb-4">Please provide a valid store ID</p>
          <Link href="/admin" className="text-ocean-600 underline">
            Go to Admin Panel
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-ocean p-3 sm:p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="mb-4 sm:mb-6 glass-card p-4 sm:p-6 rounded-2xl ring-1 ring-slate-200/50">
          <div className="flex items-center gap-3 mb-4">
            <Link
              href={`/shop/manage?id=${store.id}`}
              className="text-slate-600 hover:text-ocean-primary text-sm px-3 py-2 rounded-lg hover:bg-slate-50 transition-all font-medium"
            >
              ← Back
            </Link>
            <Link
              href="/"
              className="p-2 text-slate-600 hover:text-ocean-primary hover:bg-slate-50 rounded-lg transition-all"
              title="Go to Home"
            >
              <IconHome size={20} />
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
            <IconPackage size={32} className="text-ocean-primary" />
            Stock Management
          </h1>
          <p className="text-slate-600 mt-2 text-lg">
            {store.name} <span className="text-ocean-primary font-semibold">({store.code})</span>
          </p>
        </header>

        {/* Alerts */}
        {(outOfStockItems.length > 0 || lowStockItems.length > 0) && (
          <div className="space-y-3 mb-6">
            {outOfStockItems.length > 0 && (
              <div className="ocean-card bg-red-50 border border-red-200 p-4">
                <h3 className="font-bold text-red-700 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-ping" />
                  Out of Stock ({outOfStockItems.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {outOfStockItems.map((item) => (
                    <span
                      key={item.id}
                      className="px-3 py-1 bg-white border border-red-200 text-red-600 rounded-lg text-xs font-medium"
                    >
                      {item.master_products.name_th || item.master_products.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {lowStockItems.length > 0 && (
              <div className="ocean-card bg-yellow-50 border border-yellow-200 p-4">
                <h3 className="font-bold text-yellow-700 mb-2 flex items-center gap-2">
                  ⚠️ Low Stock Alert ({lowStockItems.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {lowStockItems.map((item) => (
                    <span
                      key={item.id}
                      className="px-3 py-1 bg-white border border-yellow-200 text-yellow-600 rounded-lg text-xs font-medium"
                    >
                      {item.master_products.name_th || item.master_products.name}: {item.quantity_in_stock}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="glass-card p-2 mb-6 flex flex-wrap gap-2 ring-1 ring-slate-200/50 rounded-2xl">
          {[
            { id: "overview" as TabType, label: "Overview", icon: IconLayoutGrid },
            { id: "requests" as TabType, label: `Request Stock ${pendingRequests.length > 0 ? `(${pendingRequests.length})` : ''}`, icon: IconSend },
            { id: "pending-delivery" as TabType, label: `Pending ${inTransitRequests.length > 0 ? `(${inTransitRequests.length})` : ''}`, icon: IconPackage },
            { id: "add-stock" as TabType, label: "Add Stock", icon: IconPlus },
            { id: "remove-stock" as TabType, label: "Remove Stock", icon: IconMinus },
            { id: "history" as TabType, label: "History", icon: IconClock },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-[100px] py-2 sm:py-3 px-3 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                activeTab === tab.id
                  ? "bg-ocean-primary text-white shadow-lg shadow-ocean-primary/20"
                  : "text-slate-500 hover:bg-slate-50 hover:text-ocean-primary"
              }`}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="ocean-card overflow-hidden">
            <div className="p-4 border-b border-neutral-200">
              <h2 className="font-semibold text-neutral-900">Product Stock</h2>
              <p className="text-sm text-neutral-500">
                {stocks.length} products • {outOfStockItems.length} out of stock • {lowStockItems.length} low stock
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-ocean-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-neutral-700">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-neutral-700">Product</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-neutral-700">In Stock</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-neutral-700">Min / Max</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-neutral-700">Unit Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {stocks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">
                        No stock records yet. Contact admin to initialize stock.
                      </td>
                    </tr>
                  ) : (
                    stocks.map((stock) => (
                      <tr
                        key={stock.id}
                        className={`hover:bg-ocean-50 transition-colors ${
                          stock.is_out_of_stock ? "bg-red-50" : stock.is_low_stock ? "bg-yellow-50" : ""
                        }`}
                      >
                        <td className="px-4 py-3">
                          {stock.is_out_of_stock ? (
                            <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded">
                              Out
                            </span>
                          ) : stock.is_low_stock ? (
                            <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs font-medium rounded">
                              Low
                            </span>
                          ) : (
                            <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded">
                              OK
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-neutral-900">
                            {stock.master_products.name_th || stock.master_products.name}
                          </div>
                          {stock.master_products.sku && (
                            <div className="text-xs text-neutral-500">SKU: {stock.master_products.sku}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div
                            className={`text-lg font-bold ${
                              stock.is_out_of_stock
                                ? "text-red-600"
                                : stock.is_low_stock
                                ? "text-yellow-600"
                                : "text-green-600"
                            }`}
                          >
                            {stock.quantity_in_stock}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-neutral-600">
                          {stock.min_stock_level} / {stock.max_stock_level}
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-neutral-700">
                          ฿{stock.unit_cost.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Request Stock Tab */}
        {activeTab === "requests" && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Low / Out of stock highlight */}
              <div className="ocean-card p-6">
                <h3 className="text-lg font-bold text-neutral-900 mb-2">Low / Out of Stock</h3>
                <p className="text-neutral-600 mb-4 text-sm">Quickly pick items that need replenishment.</p>
                {lowStockItems.length === 0 && outOfStockItems.length === 0 ? (
                  <p className="text-neutral-500">All good. No items are low or out of stock.</p>
                ) : (
                  <div className="space-y-3">
                    {[...outOfStockItems, ...lowStockItems].map((item) => {
                      const linkedCentral = centralItemsForStore.find((c) => c.product_id === item.product_id);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between p-3 rounded-lg border ${
                            item.is_out_of_stock ? "bg-red-50 border-red-200" : "bg-yellow-50 border-yellow-200"
                          }`}
                        >
                          <div>
                            <p className="font-semibold text-neutral-900">
                              {item.master_products.name_th || item.master_products.name}
                            </p>
                            <p className="text-xs text-neutral-600">
                              {item.is_out_of_stock ? "Out of stock" : "Low stock"} • Current: {item.quantity_in_stock}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!linkedCentral}
                            onClick={() => {
                              if (linkedCentral?.product_id) {
                                setRequestProductId(linkedCentral.product_id);
                                setActiveTab("requests");
                                setRequestQuantity(Math.max(1, item.max_stock_level - item.quantity_in_stock).toString());
                              }
                            }}
                            className={`px-3 py-2 rounded-lg text-sm font-medium border ${
                              linkedCentral
                                ? "bg-ocean-primary text-white border-ocean-primary"
                                : "bg-neutral-100 text-neutral-500 border-neutral-200 cursor-not-allowed"
                            }`}
                          >
                            {linkedCentral ? "Request Refill" : "Not in central"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Request Form */}
              <div className="ocean-card p-6">
                <h2 className="text-xl font-bold text-neutral-900 mb-2 flex items-center gap-2">
                  <IconBox className="text-ocean-primary" size={24} />
                  Request Stock from Central Warehouse
                </h2>
                <p className="text-neutral-600 mb-6">Request items available in the central warehouse</p>

                {centralItemsForStore.length === 0 ? (
                  <div className="text-center py-8 text-neutral-500">
                    <p>No items available in central warehouse. Contact admin to set up items.</p>
                  </div>
                ) : (
                  <form onSubmit={handleCreateRequest} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 mb-1">
                        Central Warehouse Item *
                      </label>
                      <select
                        value={requestProductId}
                        onChange={(e) => setRequestProductId(e.target.value)}
                        className="input-field"
                        required
                      >
                        <option value="">Choose an item...</option>
                        {centralItemsForStore.map((item) => (
                          <option key={item.id} value={item.product_id || ""}>
                            {(item.master_products?.name_th || item.master_products?.name || item.item_name) ?? "Item"}
                            {item.master_products?.sku ? ` (SKU: ${item.master_products.sku})` : item.item_sku ? ` (SKU: ${item.item_sku})` : ""}
                            {item.quantity_in_stock <= 10 ? " ⚠️ LOW" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700 mb-1">
                        Quantity to Request *
                      </label>
                      <input
                        type="number"
                        value={requestQuantity}
                        onChange={(e) => setRequestQuantity(e.target.value)}
                        className="input-field"
                        placeholder="Enter quantity needed"
                        required
                        min="1"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700 mb-1">
                        Notes (optional)
                      </label>
                      <textarea
                        value={requestNotes}
                        onChange={(e) => setRequestNotes(e.target.value)}
                        className="input-field"
                        rows={3}
                        placeholder="Add any additional information..."
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="btn-primary w-full py-3 disabled:opacity-50"
                    >
                      {saving ? "Submitting..." : "Submit Request"}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Central Warehouse Inventory Display (store-allowed subset) */}
            <div className="ocean-card p-6">
              <h3 className="text-lg font-bold text-neutral-900 mb-2 flex items-center gap-2">
                <IconBox size={20} />
                Available Central Warehouse Items (Linked to your products)
              </h3>
              <p className="text-sm text-neutral-500 mb-4">
                We only show items tied to products in this store to keep other inventory private.
              </p>
              {centralItemsForStore.length === 0 ? (
                <p className="text-neutral-500 text-center py-8">No linked items from central warehouse</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200">
                        <th className="text-left py-2 px-3 font-semibold text-neutral-700">Item Name</th>
                        <th className="text-left py-2 px-3 font-semibold text-neutral-700">SKU</th>
                        <th className="text-center py-2 px-3 font-semibold text-neutral-700">Stock</th>
                        <th className="text-left py-2 px-3 font-semibold text-neutral-700">Category</th>
                        <th className="text-left py-2 px-3 font-semibold text-neutral-700">Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {centralItemsForStore.map((item) => (
                        <tr key={item.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                          <td className="py-3 px-3 text-neutral-900">
                            {item.master_products?.name_th || item.master_products?.name || item.item_name}
                          </td>
                          <td className="py-3 px-3 text-neutral-600">
                            {item.master_products?.sku || item.item_sku || "-"}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`px-2 py-1 rounded text-xs font-semibold ${
                              item.quantity_in_stock <= 10
                                ? "bg-red-100 text-red-700"
                                : "bg-green-100 text-green-700"
                            }`}>
                              {item.quantity_in_stock}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-neutral-600">
                            {item.product_categories?.name_th || item.product_categories?.name || "-"}
                          </td>
                          <td className="py-3 px-3 text-neutral-600">
                            {item.storage_locations?.name_th || item.storage_locations?.name || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Existing Requests */}
            <div className="ocean-card p-6">
              <h3 className="text-lg font-bold text-neutral-900 mb-4">Your Requests</h3>
              {requests.length === 0 ? (
                <p className="text-neutral-500 text-center py-8">No requests yet</p>
              ) : (
                <div className="space-y-3">
                  {requests.map((request) => {
                    const getStatusColor = (status: string) => {
                      const colors = {
                        pending: "bg-yellow-100 text-yellow-700 border-yellow-200",
                        approved: "bg-blue-100 text-blue-700 border-blue-200",
                        in_transit: "bg-purple-100 text-purple-700 border-purple-200",
                        delivered: "bg-green-100 text-green-700 border-green-200",
                        rejected: "bg-red-100 text-red-700 border-red-200",
                        cancelled: "bg-gray-100 text-gray-700 border-gray-200",
                      };
                      return colors[status as keyof typeof colors] || "bg-gray-100 text-gray-700";
                    };

                    return (
                      <div key={request.id} className="bg-white rounded-lg p-4 border border-neutral-200">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1">
                            <h4 className="font-medium text-neutral-900">
                              {request.master_products?.name_th || request.master_products?.name || "Item"}
                            </h4>
                            <p className="text-sm text-neutral-600">
                              SKU: {request.master_products?.sku || "-"} • Requested: {request.requested_quantity} units
                              {request.approved_quantity && ` • Approved: ${request.approved_quantity} units`}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {new Date(request.requested_at).toLocaleDateString()}
                            </p>
                          </div>
                          <span className={`px-2 py-1 text-xs font-medium rounded border ${getStatusColor(request.status)}`}>
                            {request.status.replace("_", " ").toUpperCase()}
                          </span>
                        </div>
                        {request.request_notes && (
                          <p className="text-sm text-neutral-600 italic mb-2">Note: {request.request_notes}</p>
                        )}
                        {request.admin_notes && (
                          <p className="text-sm text-blue-600">Admin: {request.admin_notes}</p>
                        )}
                        {request.rejected_reason && (
                          <p className="text-sm text-red-600">Rejected: {request.rejected_reason}</p>
                        )}
                        {request.tracking_number && (
                          <p className="text-sm text-neutral-600">Tracking: {request.tracking_number}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pending Delivery Tab */}
        {activeTab === "pending-delivery" && (
          <div className="ocean-card p-6">
            <h2 className="text-xl font-bold text-neutral-900 mb-2 flex items-center gap-2">
              <IconPackage className="text-purple-600" size={24} />
              Pending Deliveries
            </h2>
            <p className="text-neutral-600 mb-6">Approved requests waiting to be received</p>

            {inTransitRequests.length === 0 ? (
              <div className="text-center py-8 text-neutral-500">
                <p>No pending deliveries</p>
              </div>
            ) : (
              <div className="space-y-4">
                {inTransitRequests.map((request) => (
                  <div key={request.id} className="bg-white rounded-lg p-6 border-2 border-purple-200">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-neutral-900">
                          {request.master_products?.name_th || request.master_products?.name || "Item"}
                        </h3>
                        <p className="text-neutral-600">
                          SKU: {request.master_products?.sku || "-"} • Approved Quantity: <strong>{request.approved_quantity}</strong> units
                        </p>
                        {request.approved_at && (
                          <p className="text-sm text-neutral-500">
                            Approved: {new Date(request.approved_at).toLocaleDateString()}
                          </p>
                        )}
                        {request.sent_at && (
                          <p className="text-sm text-neutral-500">
                            Sent: {new Date(request.sent_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <span className="px-3 py-1 text-sm font-medium rounded-lg bg-purple-100 text-purple-700 border border-purple-200">
                        {request.status === "in_transit" ? "IN TRANSIT" : "APPROVED"}
                      </span>
                    </div>

                    {request.admin_notes && (
                      <div className="mb-3 p-3 bg-blue-50 rounded-lg">
                        <p className="text-sm text-blue-700">
                          <strong>Admin Note:</strong> {request.admin_notes}
                        </p>
                      </div>
                    )}

                    {request.tracking_number && (
                      <p className="text-sm text-neutral-600 mb-3">
                        📦 Tracking: <strong>{request.tracking_number}</strong>
                      </p>
                    )}

                    {request.status === "in_transit" && (
                      <button
                        onClick={() => handleReceiveStock(request.id, request.approved_quantity!)}
                        disabled={saving}
                        className="btn-primary w-full py-3 flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <IconCheck size={20} />
                        {saving ? "Processing..." : `Confirm Receipt of ${request.approved_quantity} units`}
                      </button>
                    )}

                    {request.status === "approved" && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                        <p className="text-sm text-yellow-700">
                          ⏳ Waiting for admin to send this stock
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add Stock Tab */}
        {activeTab === "add-stock" && (
          <div className="ocean-card p-6">
            <h2 className="text-xl font-bold text-neutral-900 mb-2 flex items-center gap-2">
              <IconPlus className="text-green-600" size={24} />
              Add Stock
            </h2>
            <p className="text-neutral-600 mb-6">Increase stock quantity</p>

            {stocks.length === 0 ? (
              <div className="text-center py-8 text-neutral-500">
                <p>No products available. Contact admin to set up products.</p>
              </div>
            ) : (
              <div className="grid lg:grid-cols-2 gap-6">
                <form onSubmit={handleAddStock} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">
                      Select Product *
                    </label>
                    <select
                      value={selectedStockId}
                      onChange={(e) => setSelectedStockId(e.target.value)}
                      className="input-field"
                      required
                    >
                      <option value="">Choose a product...</option>
                      {stocks.map((stock) => (
                        <option key={stock.id} value={stock.id}>
                          {stock.master_products.name_th || stock.master_products.name} (Current: {stock.quantity_in_stock})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">
                      Quantity to Add *
                    </label>
                    <input
                      type="number"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="input-field"
                      placeholder="Enter quantity"
                      required
                      min="1"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">
                      Movement Type
                    </label>
                    <select
                      value={movementType}
                      onChange={(e) => setMovementType(e.target.value)}
                      className="input-field"
                    >
                      <option value="purchase">Purchase</option>
                      <option value="transfer_in">Transfer In</option>
                      <option value="adjustment">Adjustment</option>
                      <option value="return">Return</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">
                      Notes (optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="input-field"
                      placeholder="e.g., Purchase order #123"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-primary w-full disabled:opacity-50"
                  >
                    {saving ? "Adding..." : "➕ Add Stock"}
                  </button>
                </form>

                <div className="ocean-card bg-white border border-neutral-200 p-4 rounded-xl">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-neutral-900">Receive from Central / Requests</h3>
                    <span className="text-xs px-2 py-1 rounded bg-neutral-100 text-neutral-600">
                      {inTransitRequests.length} pending
                    </span>
                  </div>
                  {inTransitRequests.length === 0 ? (
                    <p className="text-neutral-500 text-sm">No approved deliveries yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {inTransitRequests.map((req) => (
                        <div key={req.id} className="border border-neutral-200 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-1">
                            <p className="font-medium text-neutral-900">
                              {req.master_products?.name_th || req.master_products?.name || "Item"}
                            </p>
                            <span className="text-xs px-2 py-1 rounded bg-purple-50 text-purple-700 border border-purple-200">
                              {req.status === "in_transit" ? "In Transit" : "Approved"}
                            </span>
                          </div>
                          <p className="text-sm text-neutral-600 mb-2">
                            Approved: {req.approved_quantity ?? req.requested_quantity} units
                          </p>
                          <button
                            onClick={() => handleReceiveStock(req.id, req.approved_quantity || req.requested_quantity)}
                            disabled={saving || req.status !== "in_transit"}
                            className={`w-full py-2 rounded-lg text-sm font-semibold border ${
                              req.status === "in_transit"
                                ? "bg-ocean-primary text-white border-ocean-primary"
                                : "bg-neutral-100 text-neutral-500 border-neutral-200"
                            } disabled:opacity-50`}
                          >
                            {req.status === "in_transit" ? "Confirm receipt" : "Waiting to be sent"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Remove Stock Tab */}
        {activeTab === "remove-stock" && (
          <div className="ocean-card p-6">
            <h2 className="text-xl font-bold text-neutral-900 mb-2 flex items-center gap-2">
              <IconMinus className="text-red-600" size={24} />
              Remove Stock
            </h2>
            <p className="text-neutral-600 mb-6">Decrease stock quantity</p>

            {stocks.length === 0 ? (
              <div className="text-center py-8 text-neutral-500">
                <p>No products available. Contact admin to set up products.</p>
              </div>
            ) : (
              <form onSubmit={handleRemoveStock} className="max-w-md space-y-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Select Product *
                  </label>
                  <select
                    value={selectedStockId}
                    onChange={(e) => setSelectedStockId(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="">Choose a product...</option>
                    {stocks.map((stock) => (
                      <option key={stock.id} value={stock.id}>
                        {stock.master_products.name_th || stock.master_products.name} (Available: {stock.quantity_in_stock})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Quantity to Remove *
                  </label>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="input-field"
                    placeholder="Enter quantity"
                    required
                    min="1"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Reason *
                  </label>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}
                    className="input-field"
                  >
                    <option value="sale">Sale</option>
                    <option value="waste">Waste/Damaged</option>
                    <option value="adjustment">Adjustment</option>
                    <option value="transfer_out">Transfer Out</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Notes *
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="input-field"
                    placeholder="e.g., Expired, Damaged, etc."
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="btn-danger w-full disabled:opacity-50"
                >
                  {saving ? "Removing..." : "➖ Remove Stock"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* History Tab */}
        {activeTab === "history" && (
          <div className="ocean-card overflow-hidden">
            <div className="p-4 border-b border-neutral-200">
              <h2 className="font-semibold text-neutral-900">Movement History</h2>
              <p className="text-sm text-neutral-500">Recent stock changes</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-ocean-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-neutral-700">Date</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-neutral-700">Type</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-neutral-700">Change</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-neutral-700">Before</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-neutral-700">After</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-neutral-700">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {movements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                        No movements yet.
                      </td>
                    </tr>
                  ) : (
                    movements.map((movement) => {
                      const stock = stocks.find((s) => s.id === movement.product_stock_id);
                      const isPositive = movement.quantity_change > 0;
                      return (
                        <tr key={movement.id} className="hover:bg-ocean-50 transition-colors">
                          <td className="px-4 py-3 text-sm text-neutral-600">
                            {new Date(movement.created_at).toLocaleString("th-TH", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-1 rounded text-xs font-medium bg-ocean-100 text-ocean-700">
                              {movement.movement_type.replace("_", " ").toUpperCase()}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold ${
                              isPositive ? "text-green-600" : "text-red-600"
                            }`}
                          >
                            {isPositive ? "+" : ""}
                            {movement.quantity_change}
                          </td>
                          <td className="px-4 py-3 text-right text-sm text-neutral-600">
                            {movement.quantity_before}
                          </td>
                          <td className="px-4 py-3 text-right text-sm text-neutral-900 font-medium">
                            {movement.quantity_after}
                          </td>
                          <td className="px-4 py-3 text-sm text-neutral-600">
                            {movement.notes || "-"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function ShopStockPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ShopStockContent />
    </Suspense>
  );
}
