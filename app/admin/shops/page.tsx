"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-25
///   Updated: 2025-12-27 - Redesigned material design theme
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { IconPackage } from "@tabler/icons-react";

interface Shop {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export default function ShopManagementPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    address: "",
    phone: "",
  });

  const fetchShops = useCallback(async () => {
    const response = await fetch("/api/stores");
    const payload = await response.json();
    if (!response.ok) {
      toast.error("Failed to fetch shops: " + (payload.error || "Unknown error"));
    } else {
      setShops(payload.stores || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const loadData = async () => {
      await fetchShops();
    };
    loadData();
  }, [fetchShops]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingShop) {
      // Update
      const response = await fetch(`/api/stores/${editingShop.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name,
            code: formData.code,
            address: formData.address || null,
            phone: formData.phone || null,
          }),
        }
      );
      const payload = await response.json();

      if (!response.ok) {
        toast.error("Failed to update shop: " + (payload.error || "Unknown error"));
      } else {
        toast.success("Shop updated successfully!");
        fetchShops();
        closeModal();
      }
    } else {
      // Create
      const response = await fetch("/api/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          code: formData.code,
          address: formData.address || null,
          phone: formData.phone || null,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error("Failed to create shop: " + (payload.error || "Unknown error"));
      } else {
        toast.success("Shop created successfully!");
        fetchShops();
        closeModal();
      }
    }
  };

  const handleDelete = async (shop: Shop) => {
    if (!confirm(`Are you sure you want to delete "${shop.name}"?`)) return;

    const response = await fetch(`/api/stores/${shop.id}`, { method: "DELETE" });
    const payload = await response.json();

    if (!response.ok) {
      toast.error("Failed to delete shop: " + (payload.error || "Unknown error"));
    } else {
      toast.success("Shop deleted successfully!");
      fetchShops();
    }
  };

  const toggleActive = async (shop: Shop) => {
    const response = await fetch(`/api/stores/${shop.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !shop.is_active }),
      }
    );
    const payload = await response.json();

    if (!response.ok) {
      toast.error("Failed to update shop status: " + (payload.error || "Unknown error"));
    } else {
      toast.success(`Shop ${shop.is_active ? "deactivated" : "activated"}`);
      fetchShops();
    }
  };

  const openCreateModal = () => {
    setEditingShop(null);
    setFormData({ name: "", code: "", address: "", phone: "" });
    setShowModal(true);
  };

  const openEditModal = (shop: Shop) => {
    setEditingShop(shop);
    setFormData({
      name: shop.name,
      code: shop.code,
      address: shop.address || "",
      phone: shop.phone || "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingShop(null);
    setFormData({ name: "", code: "", address: "", phone: "" });
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="bg-white p-6 rounded-xl border border-gray-200">
              <div className="h-8 bg-gray-200 rounded-lg w-48 mb-4"></div>
              <div className="h-4 bg-gray-100 rounded w-64"></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white p-6 rounded-xl h-64 border border-gray-200"></div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header Section */}
        <header className="bg-white rounded-xl p-6 sm:p-8 shadow-sm border border-gray-200">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
                🏪 Shop Management
              </h1>
              <p className="text-gray-600 text-sm sm:text-base">
                Manage all registered shops and branches
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="px-6 py-3 bg-ocean-primary text-white rounded-lg hover:bg-ocean-light hover:shadow-md transition-all duration-200 font-semibold shadow-sm w-full lg:w-auto flex items-center justify-center gap-2"
            >
              <span>✨ Add New Shop</span>
            </button>
          </div>

          {/* Stats Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6">
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{shops.length}</div>
              <div className="text-gray-600 text-xs sm:text-sm font-medium">Total Shops</div>
            </div>
            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="text-2xl sm:text-3xl font-bold text-green-700">
                {shops.filter((s) => s.is_active).length}
              </div>
              <div className="text-green-700 text-xs sm:text-sm font-medium">Active</div>
            </div>
            <div className="bg-red-50 rounded-lg p-4 border border-red-200 col-span-2 sm:col-span-1">
              <div className="text-2xl sm:text-3xl font-bold text-red-700">
                {shops.filter((s) => !s.is_active).length}
              </div>
              <div className="text-red-700 text-xs sm:text-sm font-medium">Inactive</div>
            </div>
          </div>
        </header>

        {/* Shop Management Submenu */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Shop Management</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                href="/admin/stock"
                className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 hover:bg-white hover:border-ocean-primary hover:shadow-md transition-all duration-200 group"
              >
                <div className="p-3 bg-ocean-primary/10 rounded-lg group-hover:bg-ocean-primary/20">
                  <IconPackage size={24} className="text-ocean-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900">Stock Management</h3>
                  <p className="text-sm text-slate-600">Manage inventory across stores</p>
                </div>
                <span className="text-slate-400 group-hover:text-ocean-primary">→</span>
              </Link>
              <Link
                href="/admin/stock-requests"
                className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 hover:bg-white hover:border-wave-teal hover:shadow-md transition-all duration-200 group"
              >
                <div className="p-3 bg-wave-teal/10 rounded-lg group-hover:bg-wave-teal/20">
                  <IconPackage size={24} className="text-wave-teal" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900">Stock Requests</h3>
                  <p className="text-sm text-slate-600">Review and approve stock requests</p>
                </div>
                <span className="text-slate-400 group-hover:text-wave-teal">→</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Shops Grid */}
        {shops.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-200">
            <div className="text-6xl mb-4">🏝️</div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Shops Yet</h3>
            <p className="text-gray-600 mb-6">
              Get started by creating your first shop
            </p>
            <button
              onClick={openCreateModal}
              className="px-6 py-3 bg-ocean-primary text-white rounded-lg hover:bg-ocean-light hover:shadow-md transition-all duration-200 font-semibold shadow-sm inline-block"
            >
              Create First Shop
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {shops.map((shop) => (
              <div
                key={shop.id}
                className="bg-white rounded-xl overflow-hidden shadow-sm border border-gray-200 hover:shadow-md hover:border-gray-300 transition-all duration-200 group flex flex-col"
              >
                {/* Card Header */}
                <div className="bg-gray-50 p-5 border-b border-gray-200">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {shop.name}
                      </h3>
                      <code className="inline-block px-3 py-1 bg-white rounded-md text-xs font-mono text-gray-700 border border-gray-200">
                        {shop.code}
                      </code>
                    </div>
                    <button
                      onClick={() => toggleActive(shop)}
                      className={`px-3 py-1.5 text-xs rounded-full font-semibold transition-all duration-200 ${shop.is_active
                          ? "bg-green-100 text-green-700 border border-green-200 hover:bg-green-200"
                          : "bg-red-100 text-red-700 border border-red-200 hover:bg-red-200"
                        }`}
                    >
                      {shop.is_active ? "● Active" : "○ Inactive"}
                    </button>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <span className="text-gray-500">📍</span>
                      <span className="text-gray-700 flex-1">
                        {shop.address || "No address provided"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">📞</span>
                      <span className="text-gray-700">
                        {shop.phone || "No phone"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="p-4 bg-white border-b border-gray-200">
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <a
                      href={`/shop/manage?id=${shop.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 text-xs bg-ocean-primary text-white rounded-lg hover:bg-ocean-light hover:shadow-lg font-medium transition-all duration-300 border border-ocean-primary/40 text-center hover:scale-105 active:scale-95"
                    >
                      📦 Menu
                    </a>
                    <a
                      href={`/shop?id=${shop.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 text-xs bg-wave-teal text-white rounded-lg hover:bg-wave-aqua hover:shadow-lg font-medium transition-all duration-300 border border-wave-teal/40 text-center hover:scale-105 active:scale-95"
                    >
                      🖥️ Kiosk
                    </a>
                    <a
                      href={`/staff?store=${shop.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 hover:shadow-lg font-medium transition-all duration-300 border border-emerald-600/40 text-center hover:scale-105 active:scale-95"
                    >
                      👨‍🍳 Staff
                    </a>
                    <a
                      href={`/shop/test?id=${shop.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 text-xs bg-amber-500 text-white rounded-lg hover:bg-amber-600 hover:shadow-lg font-medium transition-all duration-300 border border-amber-500/40 text-center hover:scale-105 active:scale-95"
                    >
                      🧪 Test
                    </a>
                  </div>

                  {/* Management Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEditModal(shop)}
                      className="flex-1 px-3 py-2 text-xs bg-ocean-primary text-white rounded-lg hover:bg-ocean-light font-medium transition-all duration-200 hover:shadow-md"
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(shop.id);
                        toast.success("Shop ID copied!");
                      }}
                      className="px-3 py-2 text-xs bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 hover:text-gray-900 font-medium transition-all duration-200"
                      title="Copy Shop ID"
                    >
                      📋
                    </button>
                    <button
                      onClick={() => handleDelete(shop)}
                      className="px-3 py-2 text-xs bg-red-100 text-red-700 rounded-lg hover:bg-red-200 hover:text-red-800 font-medium transition-all duration-200"
                      title="Delete Shop"
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                {/* Card Footer - Created Date */}
                <div className="px-4 pb-3 bg-white">
                  <div className="text-xs text-gray-500">
                    Created: {new Date(shop.created_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl transform transition-all animate-in zoom-in-95 duration-200 overflow-hidden border border-gray-200">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-ocean-primary to-ocean-light p-6 border-b border-ocean-primary/10">
                <h2 className="text-2xl sm:text-3xl font-bold text-white drop-shadow-lg">
                  {editingShop ? "✏️ Edit Shop" : "✨ Add New Shop"}
                </h2>
                <p className="text-white/90 text-sm mt-1">
                  {editingShop
                    ? "Update shop information"
                    : "Create a new shop or branch"}
                </p>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-800">
                    Shop Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-wave-teal focus:border-transparent transition-all backdrop-blur-sm text-gray-800 placeholder:text-gray-400"
                    placeholder="e.g., Central Branch"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-800">
                    Shop Code <span className="text-rose-500">*</span>
                    <span className="font-normal text-gray-500 ml-1">
                      (unique identifier)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        code: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-wave-teal focus:border-transparent transition-all backdrop-blur-sm font-mono text-gray-800 placeholder:text-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                    placeholder="e.g., SHOP01"
                    required
                    disabled={!!editingShop}
                  />
                  {editingShop && (
                    <p className="text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
                      ⚠️ Code cannot be changed after creation
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-800">
                    Address
                  </label>
                  <textarea
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-wave-teal focus:border-transparent transition-all backdrop-blur-sm text-gray-800 placeholder:text-gray-400 resize-none"
                    rows={3}
                    placeholder="Shop address..."
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-800">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-wave-teal focus:border-transparent transition-all backdrop-blur-sm text-gray-800 placeholder:text-gray-400"
                    placeholder="e.g., 02-xxx-xxxx"
                  />
                </div>

                {/* Modal Actions */}
                <div className="flex flex-col sm:flex-row gap-3 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 hover:border-gray-400 font-semibold transition-all duration-200 order-2 sm:order-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-6 py-3 bg-ocean-primary text-white rounded-lg hover:bg-ocean-light hover:shadow-md transition-all duration-200 font-semibold shadow-sm order-1 sm:order-2"
                  >
                    {editingShop ? "💾 Save Changes" : "✨ Create Shop"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
