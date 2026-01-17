"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

interface QueueOrder {
  id: string;
  order_number: string;
  status: "ready" | "completed" | "cancelled" | "pending" | "confirmed" | "preparing";
  total_amount: number;
  created_at: string;
  ready_at: string | null;
}


function QueueContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams?.get("storeId") || searchParams?.get("id") || null;

  const [orders, setOrders] = useState<QueueOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReadyOrders = async () => {
      if (!storeId) {
        setLoading(false);
        return;
      }

      const response = await fetch(`/api/store/orders?storeId=${storeId}&status=ready`);
      if (response.ok) {
        const payload = await response.json();
        setOrders((payload.orders as QueueOrder[]) || []);
      }
      setLoading(false);
    };

    fetchReadyOrders();

    const interval = setInterval(fetchReadyOrders, 5000);
    return () => clearInterval(interval);
  }, [storeId]);

  const markCompleted = async (orderId: string) => {
    const now = new Date().toISOString();
    const response = await fetch(`/api/store/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId, status: "completed", completedAt: now }),
    });
    if (response.ok) {
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-3 sm:p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl sm:text-5xl mb-3 sm:mb-4">⏳</div>
          <p className="text-gray-700 text-sm sm:text-base">กำลังโหลดคิวรับสินค้า...</p>
        </div>
      </main>
    );
  }

  if (!storeId) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-3 sm:p-6 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 max-w-md w-full text-center">
          <div className="text-4xl sm:text-5xl mb-2 sm:mb-4">🏪</div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1 sm:mb-2">ไม่พบร้านค้า</h1>
          <p className="text-gray-600 mb-3 sm:mb-4 text-sm sm:text-base">กรุณาเพิ่ม ?id=UUID ที่ URL</p>
          <Link
            href="/admin/shops"
            className="inline-block px-4 sm:px-6 py-2 sm:py-3 bg-gradient-to-r from-[#5ac8d8] to-[#4cb3c0] text-white rounded-xl font-semibold hover:shadow-lg transition-all text-sm sm:text-base"
          >
            ไปหน้าจัดการร้านค้า
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-3 sm:p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
          <Link
            href={`/shop?id=${storeId}`}
            className="px-3 sm:px-4 py-2 bg-white rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-colors text-sm sm:text-base"
          >
            ← กลับไปเลือกสินค้า
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">คิวรับสินค้า</h1>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 text-center">
            <div className="text-4xl sm:text-5xl mb-2">✅</div>
            <p className="text-gray-700 text-sm sm:text-base">ยังไม่มีออเดอร์ที่พร้อมรับ</p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {orders.map((o) => (
              <div key={o.id} className="bg-white rounded-2xl shadow-lg p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1">
                    <span className="font-mono text-lg sm:text-xl font-bold text-gray-900">{o.order_number}</span>
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs">พร้อมรับ</span>
                  </div>
                  <p className="text-xs sm:text-sm text-gray-600">
                    สั่งเมื่อ {new Date(o.created_at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                    {o.ready_at && ` • พร้อมรับตั้งแต่ ${new Date(o.ready_at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}`}
                  </p>
                </div>
                <button
                  onClick={() => markCompleted(o.id)}
                  className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 text-sm sm:text-base whitespace-nowrap"
                >
                  ✓ รับสินค้าแล้ว
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default function QueuePage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <QueueContent />
    </Suspense>
  );
}
