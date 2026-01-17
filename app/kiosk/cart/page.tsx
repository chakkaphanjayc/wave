"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CartItem, CartSelection } from "@/types/cart";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";

export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    const loadCart = () => {
      const existing = localStorage.getItem("cart");
      if (existing) {
        setCart(JSON.parse(existing));
      }
    };
    loadCart();
  }, []);

  const updateCart = (newCart: CartItem[]) => {
    setCart(newCart);
    localStorage.setItem("cart", JSON.stringify(newCart));
  };

  const sumSelections = (selected: CartItem["selectedOptions"]) => {
    return Object.values(selected).reduce((sum, value) => {
      if (Array.isArray(value)) {
        return sum + value.reduce((inner, v) => inner + v.priceDelta, 0);
      }
      return sum + value.priceDelta;
    }, 0);
  };

  const updateQuantity = (itemId: string, delta: number) => {
    const updated = cart.map((item) => {
      if (item.id === itemId) {
        const newQty = Math.max(1, item.quantity + delta);
        const optionsSum = sumSelections(item.selectedOptions);
        return { ...item, quantity: newQty, totalPrice: (item.basePrice + optionsSum) * newQty };
      }
      return item;
    });
    updateCart(updated);
  };

  const removeItem = (itemId: string) => {
    updateCart(cart.filter((item) => item.id !== itemId));
    toast.success("Item removed");
  };

  const clearCart = () => {
    updateCart([]);
    toast.success("Cart cleared");
  };

  const handleCheckout = () => {
    try {
      const storeId = typeof window !== 'undefined' ? localStorage.getItem('kiosk_store_id') : null;
      router.push(`/kiosk/payment${storeId ? `?id=${storeId}` : ''}`);
    } catch {
      router.push('/kiosk/payment');
    }
  };

  const total = cart.reduce((a, item) => a + item.totalPrice, 0);

  if (cart.length === 0) {
    return (
      <main className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-3xl mx-auto">
          <header className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Your Cart</h1>
          </header>
          <div className="bg-white rounded-xl p-8 text-center shadow-sm">
            <p className="text-gray-600 mb-4">Your cart is empty</p>
            <button onClick={() => router.push("/kiosk")} className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium">
              Browse Menu
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto">
        <header className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Your Cart ({cart.length} items)</h1>
          <button onClick={() => router.push("/kiosk")} className="text-indigo-600 hover:text-indigo-700 font-medium">
            Continue Shopping
          </button>
        </header>

        <div className="bg-white rounded-xl shadow-sm divide-y">
          {cart.map((item) => (
            <div key={item.id} className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="font-bold text-gray-900">{item.productName}</h3>
                  <div className="text-sm text-gray-600 mt-1 space-y-0.5">
                    {Object.entries(item.selectedOptions).map(([key, val]) => {
                      if (Array.isArray(val)) {
                        return (
                          <div key={key} className="space-y-0.5">
                            {val.map((v: CartSelection) => (
                              <div key={v.id}>
                                {v.label}
                                {v.priceDelta !== 0 && <span className="text-gray-500"> (+฿{v.priceDelta})</span>}
                              </div>
                            ))}
                          </div>
                        );
                      }
                      return (
                        <div key={key}>
                          {val.label}
                          {val.priceDelta !== 0 && <span className="text-gray-500"> (+฿{val.priceDelta})</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="text-lg font-bold text-gray-900 mt-2">฿{item.totalPrice}</div>
                </div>
                <button onClick={() => removeItem(item.id)} className="text-red-500 hover:text-red-700 text-sm font-medium">
                  Remove
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button onClick={() => updateQuantity(item.id, -1)} className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-100 font-bold text-lg" disabled={item.quantity <= 1}>
                  −
                </button>
                <span className="font-semibold text-gray-900 w-12 text-center">{item.quantity}</span>
                <button onClick={() => updateQuantity(item.id, 1)} className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-100 font-bold text-lg">
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="mt-6 bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between text-lg mb-4">
            <span className="text-gray-700">Subtotal:</span>
            <span className="font-bold text-gray-900">฿{total}</span>
          </div>
          <div className="flex items-center justify-between text-2xl font-bold text-gray-900 mb-6 pb-4 border-b">
            <span>Total:</span>
            <span>฿{total}</span>
          </div>

          <div className="flex gap-3">
            <button onClick={clearCart} className="px-6 py-3 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 font-medium transition-all duration-300 hover:scale-105 active:scale-95">
              Clear Cart
            </button>
            <button onClick={handleCheckout} className="flex-1 px-6 py-3 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-lg font-medium text-lg transition-all duration-300 hover:scale-105 active:scale-95">
              Proceed to Checkout
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
