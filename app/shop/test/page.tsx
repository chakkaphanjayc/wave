"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-26
///-----------------------------------------------------------------
import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

interface TestResult {
  name: string;
  status: "pass" | "fail" | "pending";
  message?: string;
  data?: unknown;
}


function TestContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams?.get("storeId") || searchParams?.get("id") || null;

  const [store, setStore] = useState<{ id: string; name: string; code: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<TestResult[]>([]);

  const fetchStore = useCallback(async (id: string) => {
    const response = await fetch(`/api/stores/public/${id}`);
    const payload = await response.json();

    if (!response.ok || !payload.store) {
      toast.error("Store not found");
    } else {
      setStore(payload.store);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const loadStore = async () => {
      if (!storeId) {
        setLoading(false);
        return;
      }
      await fetchStore(storeId);
    };
    loadStore();
  }, [storeId, fetchStore]);

  const runTests = async () => {
    if (!storeId) return;

    setRunning(true);
    setResults([]);

    const testResults: TestResult[] = [];

    // Test 1: Store exists
    testResults.push({ name: "Store Existence", status: "pending" });
    setResults([...testResults]);
    await sleep(300);

    const storeResponse = await fetch(`/api/stores/public/${storeId}`);
    const storePayload = await storeResponse.json();

    testResults[0] = !storeResponse.ok
      ? { name: "Store Existence", status: "fail", message: storePayload.error || "Store not found" }
      : { name: "Store Existence", status: "pass", data: storePayload.store };
    setResults([...testResults]);

    // Test 2: Categories available
    testResults.push({ name: "Categories Loaded", status: "pending" });
    setResults([...testResults]);
    await sleep(300);

    const categoriesResponse = await fetch("/api/catalog/public/categories");
    const categoriesPayload = await categoriesResponse.json();

    testResults[1] = !categoriesResponse.ok
      ? { name: "Categories Loaded", status: "fail", message: categoriesPayload.error || "Failed" }
      : { name: "Categories Loaded", status: "pass", message: `${categoriesPayload.categories?.length || 0} categories` };
    setResults([...testResults]);

    // Test 3: Products available
    testResults.push({ name: "Products Loaded", status: "pending" });
    setResults([...testResults]);
    await sleep(300);

    const productsResponse = await fetch("/api/catalog/public/products");
    const productsPayload = await productsResponse.json();

    testResults[2] = !productsResponse.ok
      ? { name: "Products Loaded", status: "fail", message: productsPayload.error || "Failed" }
      : { name: "Products Loaded", status: "pass", message: `${productsPayload.products?.length || 0} products` };
    setResults([...testResults]);

    // Test 4: Can create test order
    testResults.push({ name: "Order Creation", status: "pending" });
    setResults([...testResults]);
    await sleep(300);

    const orderResponse = await fetch("/api/orders/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId,
        channel: "kiosk",
        subtotal: 99.99,
        taxAmount: 0,
        totalAmount: 99.99,
        items: [
          {
            product_name: "Test Item",
            quantity: 1,
            unit_price: 99.99,
            subtotal: 99.99,
            total: 99.99,
          },
        ],
      }),
    });
    const orderPayload = await orderResponse.json();

    if (!orderResponse.ok) {
      testResults[3] = { name: "Order Creation", status: "fail", message: orderPayload.error || "Failed" };
    } else {
      testResults[3] = { name: "Order Creation", status: "pass", data: orderPayload.order };
      if (orderPayload?.order?.id) {
        await fetch(`/api/orders/${orderPayload.order.id}`, { method: "DELETE" });
      }
    }
    setResults([...testResults]);

    setRunning(false);

    const passed = testResults.filter((r) => r.status === "pass").length;
    const total = testResults.length;
    if (passed === total) {
      toast.success(`All ${total} tests passed! ✅`);
    } else {
      toast.error(`${passed}/${total} tests passed`);
    }
  };

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p className="text-white">Loading...</p>
        </div>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
        <div className="text-center bg-white rounded-2xl p-8 max-w-md">
          <div className="text-6xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Store Not Found</h1>
          <p className="text-gray-600 mb-4">Please provide a valid store ID</p>
          <a href="/admin/shops" className="text-indigo-600 underline">
            Go to Shop Management
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-900 p-6">
      <div className="max-w-4xl mx-auto">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white">{store.name}</h1>
              <p className="text-gray-400 mt-1">System Test Panel</p>
              <code className="text-xs text-gray-500 font-mono">{store.id}</code>
            </div>
            <a
              href="/admin/shops"
              className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700"
            >
              ← Back to Shops
            </a>
          </div>
        </header>

        <div className="bg-gray-800 rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-white">Quick Links</h2>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <a
              href={`/shop?id=${store.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 bg-green-900/30 border border-green-700 rounded-lg hover:bg-green-900/50 transition-colors"
            >
              <div className="text-3xl mb-2">🖥️</div>
              <div className="font-semibold text-white">Kiosk</div>
              <div className="text-sm text-gray-400">Customer ordering</div>
            </a>
            <a
              href={`/staff?store=${store.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 bg-purple-900/30 border border-purple-700 rounded-lg hover:bg-purple-900/50 transition-colors"
            >
              <div className="text-3xl mb-2">👨‍🍳</div>
              <div className="font-semibold text-white">Staff Dashboard</div>
              <div className="text-sm text-gray-400">Order management</div>
            </a>
            <a
              href={`/order?store=${store.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 bg-blue-900/30 border border-blue-700 rounded-lg hover:bg-blue-900/50 transition-colors"
            >
              <div className="text-3xl mb-2">📱</div>
              <div className="font-semibold text-white">Mobile Order</div>
              <div className="text-sm text-gray-400">QR ordering</div>
            </a>
          </div>
        </div>

        <div className="bg-gray-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-white">System Tests</h2>
            <button
              onClick={runTests}
              disabled={running}
              className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {running ? "Running..." : "Run All Tests"}
            </button>
          </div>

          {results.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <div className="text-5xl mb-3">🧪</div>
              <p>Click &quot;Run All Tests&quot; to start</p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((result, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-lg border ${result.status === "pass"
                    ? "bg-green-900/20 border-green-700"
                    : result.status === "fail"
                      ? "bg-red-900/20 border-red-700"
                      : "bg-gray-700 border-gray-600"
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">
                        {result.status === "pass"
                          ? "✅"
                          : result.status === "fail"
                            ? "❌"
                            : "⏳"}
                      </span>
                      <div>
                        <h3 className="font-semibold text-white">{result.name}</h3>
                        {result.message && (
                          <p className="text-sm text-gray-400 mt-1">{result.message}</p>
                        )}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium ${result.status === "pass"
                        ? "bg-green-700 text-green-100"
                        : result.status === "fail"
                          ? "bg-red-700 text-red-100"
                          : "bg-gray-600 text-gray-200"
                        }`}
                    >
                      {result.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function TestPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <TestContent />
    </Suspense>
  );
}
