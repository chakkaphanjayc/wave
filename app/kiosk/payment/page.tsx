"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-08
///-----------------------------------------------------------------
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { IconArrowLeft } from "@tabler/icons-react";
import { CartItem, CartSelection } from "@/types/cart";

export default function PaymentPage() {
  const router = useRouter();

  const [storeId, setStoreId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState<"cash" | "qr" | "card">("cash");

  useEffect(() => {
    const queryId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get('id') : null;
    const resolved = queryId || (typeof window !== "undefined" ? localStorage.getItem("kiosk_store_id") : null);
    setStoreId(resolved);

    if (typeof window !== "undefined") {
      const existing = localStorage.getItem("cart");
      setCart(existing ? JSON.parse(existing) : []);
    }
    setLoading(false);
  }, []);

  const total = useMemo(() => cart.reduce((sum, item) => sum + (item.totalPrice * item.quantity), 0), [cart]);

  const placeOrder = async () => {
    if (!storeId) {
      toast.error("Store ID missing");
      return;
    }
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }

    setSubmitting(true);
    try {
      const items = cart.map((item) => {
        const unitPrice = item.quantity > 0 ? item.totalPrice / item.quantity : item.totalPrice;
        return {
          product_name: item.productName,
          quantity: item.quantity,
          unit_price: unitPrice,
          subtotal: unitPrice * item.quantity,
          total: unitPrice * item.quantity,
          selected_options: item.selectedOptions || {},
        };
      });

      const response = await fetch("/api/orders/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          channel: "kiosk",
          totalAmount: total,
          items,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to place order");
      }

      const payload = await response.json();
      const orderNumber = payload.order?.order_number;

      toast.success(`ชำระเงินสำเร็จ • ออเดอร์ #${orderNumber}`);
      if (typeof window !== "undefined") {
        localStorage.removeItem("cart");
      }
      router.push(`/kiosk${storeId ? `?id=${storeId}` : ""}`);
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`ไม่สามารถชำระเงินได้: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="loading-spinner" />
      </main>
    );
  }

  if (!storeId) {
    return (
      <main className="min-h-screen bg-neutral-50 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
          <div className="text-6xl mb-4">🏪</div>
          <h1 className="text-xl font-bold mb-2">ไม่พบร้านค้า</h1>
          <p className="text-neutral-600">กรุณากลับไปที่ Kiosk และตั้งค่าร้านค้า</p>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="min-h-screen bg-neutral-50 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
          <div className="text-6xl mb-4">🛒</div>
          <h1 className="text-xl font-bold mb-2">ไม่มีสินค้าในตะกร้า</h1>
          <button onClick={() => router.push(`/kiosk?id=${storeId}`)} className="btn-primary mt-4">กลับไปเลือกสินค้า</button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-50 p-6">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors mb-4"
        >
          <IconArrowLeft size={20} />
          <span className="text-sm font-medium">ย้อนกลับ</span>
        </button>
      </div>
      <div className="max-w-3xl mx-auto grid md:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl p-6 shadow-sm">
          <h2 className="text-lg font-bold mb-4">วิธีชำระเงิน</h2>
          <div className="space-y-3">
            <label className={`block p-4 rounded-xl border ${method === 'cash' ? 'border-ocean-primary bg-ocean-primary/5' : 'border-neutral-200'}`}>
              <input type="radio" name="method" className="mr-2" checked={method==='cash'} onChange={() => setMethod('cash')} /> ชำระเงินสด
            </label>
            <label className={`block p-4 rounded-xl border ${method === 'qr' ? 'border-ocean-primary bg-ocean-primary/5' : 'border-neutral-200'}`}>
              <input type="radio" name="method" className="mr-2" checked={method==='qr'} onChange={() => setMethod('qr')} /> QR พร้อมเพย์
            </label>
            <label className={`block p-4 rounded-xl border ${method === 'card' ? 'border-ocean-primary bg-ocean-primary/5' : 'border-neutral-200'}`}>
              <input type="radio" name="method" className="mr-2" checked={method==='card'} onChange={() => setMethod('card')} /> บัตรเครดิต/เดบิต
            </label>
          </div>
        </section>

        <section className="bg-white rounded-2xl p-6 shadow-sm">
          <h2 className="text-lg font-bold mb-4">สรุปรายการ</h2>
          <div className="space-y-3 max-h-72 overflow-auto">
            {cart.map((item) => (
              <div key={item.id} className="flex items-start justify-between border-b pb-3">
                <div>
                  <div className="font-semibold">{item.productName}</div>
                  <div className="text-sm text-neutral-600">
                    {/* Show selections if present */}
                    {item.selectedOptions && Object.entries(item.selectedOptions).map(([k, val]) => {
                      if (Array.isArray(val)) {
                        return val.map((v: CartSelection) => (
                          <div key={v.id}>• {v.label} {v.priceDelta !== 0 && <span className="text-neutral-500">(+฿{v.priceDelta})</span>}</div>
                        ));
                      }
                      return (
                        <div key={k}>• {val.label} {val.priceDelta !== 0 && <span className="text-neutral-500">(+฿{val.priceDelta})</span>}</div>
                      );
                    })}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">฿{item.totalPrice}</div>
                  <div className="text-xs text-neutral-500">x {item.quantity}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-xl font-bold mt-4">
            <span>ยอดรวม</span>
            <span>฿{total}</span>
          </div>
          <button disabled={submitting} onClick={placeOrder} className="btn-primary w-full py-4 text-lg mt-4">
            {submitting ? 'กำลังชำระเงิน...' : 'ชำระเงิน'}
          </button>
        </section>
      </div>
    </main>
  );
}
