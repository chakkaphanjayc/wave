"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-25
///-----------------------------------------------------------------
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";


function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const error = searchParams?.get("error") || null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(payload.error || "Login failed");
        setLoading(false);
        return;
      }

      const profile = payload.profile;

      // Determine redirect based on role and permissions
      let redirectPath = "/admin"; // default

      if (profile.role === "super_admin") {
        redirectPath = "/admin";
      } else if (profile.permissions?.admin_access) {
        // User has explicit admin access permission
        redirectPath = "/admin";
      } else if (profile.role === "manager" || profile.role === "staff") {
        // Redirect to store management
        if (profile.store_id) {
          redirectPath = `/shop/manage?storeId=${profile.store_id}`;
        } else {
          toast.error("No store assigned. Please contact administrator.");
          await fetch("/api/auth/logout", { method: "POST" });
          setLoading(false);
          return;
        }
      }

      const displayName = profile.full_name || profile.email;
      toast.success(`Welcome back, ${displayName}!`);

      // Use replace to prevent back button issues
      router.replace(redirectPath);
      router.refresh();
    } catch (err) {
      toast.error("An error occurred");
      console.error(err);
    }

    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-ocean-primary via-wave-teal to-ocean-light flex items-center justify-center p-6">
      <div className="glass-card bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl max-w-md w-full p-8 border border-white/50">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-gradient-to-br from-ocean-primary to-wave-teal rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <span className="text-4xl">🌊</span>
          </div>
          <h1 className="text-3xl font-bold text-text-primary">Wave Login</h1>
          <p className="text-text-secondary mt-2">Management System</p>
        </div>

        {error === "unauthorized" && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
            ⚠️ You don&apos;t have permission to access this page.
          </div>
        )}

        {error === "no_store_assigned" && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm">
            ⚠️ No store assigned to your account. Please contact administrator.
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-text-primary mb-2">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-white/80 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent text-gray-900 transition-all"
              placeholder="user@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-text-primary mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-white/80 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent text-gray-900 transition-all"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:shadow-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-8 p-4 bg-ocean-foam/30 rounded-xl border border-ocean-primary/20">
          <h3 className="font-semibold text-text-primary mb-2 text-sm">ℹ️ Role-Based Access</h3>
          <ul className="text-xs text-text-secondary space-y-1">
            <li>• <strong>Super Admin</strong>: Full admin panel access</li>
            <li>• <strong>Manager</strong>: Store management (can be granted admin access)</li>
            <li>• <strong>Staff</strong>: Store view-only (unless granted permissions)</li>
          </ul>
        </div>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <AdminLoginForm />
    </Suspense>
  );
}
