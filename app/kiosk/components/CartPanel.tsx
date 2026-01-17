"use client";

import { Product } from "@/types/catalog";
import { useMemo } from "react";

export type CartItem = {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
};

export function CartPanel({ items, onPlaceOrder, onClear }: { items: CartItem[]; onPlaceOrder: () => void; onClear: () => void }) {
  const total = useMemo(() => items.reduce((a, i) => a + i.unitPrice * i.qty, 0), [items]);
  return (
    <div className="sticky bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-lg">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className="text-sm text-gray-700">รายการ: <span className="font-semibold">{items.length}</span> | รวม: <span className="font-bold text-lg text-gray-900">฿{total}</span></div>
        <div className="flex gap-2">
          <button className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100" onClick={onClear}>ล้างตะกร้า</button>
          <button className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50" onClick={onPlaceOrder} disabled={!items.length}>สั่งออเดอร์ (mock)</button>
        </div>
      </div>
    </div>
  );
}
