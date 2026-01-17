"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-25
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

interface Order {
  id: string;
  order_number: string;
  status: string;
  channel: string;
  total_amount: number;
  note: string | null;
  customer_name: string | null;
  created_at: string;
  store_id: string;
  stores: {
    id: string;
    name: string;
    code: string;
  }[] | null;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  const fetchOrders = useCallback(async (statusFilter: string) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    params.set("limit", "50");

    const response = await fetch(`/api/orders?${params.toString()}`);
    if (!response.ok) {
      const error = await response.json();
      toast.error(`Failed to fetch orders: ${error.error || response.statusText}`);
    } else {
      const data = await response.json();
      setOrders((data.orders as Order[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const loadData = async () => {
      await fetchOrders(filter);
    };
    loadData();
  }, [filter, fetchOrders]);

  const statusColors: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-700",
    confirmed: "bg-blue-100 text-blue-700",
    preparing: "bg-purple-100 text-purple-700",
    ready: "bg-green-100 text-green-700",
    completed: "bg-gray-100 text-gray-700",
    cancelled: "bg-red-100 text-red-700",
  };

  if (loading) {
    return (
      <main className="p-6">
        <div className="max-w-7xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="p-6">
      <div className="max-w-7xl mx-auto">
        <header className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Orders Overview</h1>
          <p className="text-gray-600 mt-1">View all orders across all shops</p>
        </header>

        {/* Filters */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {["all", "pending", "confirmed", "preparing", "ready", "completed", "cancelled"].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap capitalize ${
                filter === status ? "bg-indigo-600 text-white" : "bg-white text-gray-700 border hover:bg-gray-50"
              }`}
            >
              {status === "all" ? "All Orders" : status}
            </button>
          ))}
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Order #</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Shop</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Channel</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Total</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Customer</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No orders found
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50">
                    <td className="px-4 py-4">
                      <code className="font-mono text-sm">{order.order_number}</code>
                    </td>
                    <td className="px-4 py-4">
                      {order.stores && order.stores.length > 0 ? (
                        <div>
                          <div className="font-medium text-gray-900">{order.stores[0].name}</div>
                          <code className="text-xs text-gray-500">{order.stores[0].code}</code>
                        </div>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`px-3 py-1 text-sm rounded-full font-medium ${statusColors[order.status] || "bg-gray-100"}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600 capitalize">{order.channel}</td>
                    <td className="px-4 py-4 font-semibold text-gray-900">฿{order.total_amount}</td>
                    <td className="px-4 py-4 text-sm text-gray-600">{order.customer_name || "-"}</td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {new Date(order.created_at).toLocaleString("th-TH")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
