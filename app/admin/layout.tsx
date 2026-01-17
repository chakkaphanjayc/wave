"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14 (M3 Redesign)
///-----------------------------------------------------------------
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { AdminSidebar } from "./components/AdminSidebar";
import { UserProfileNav } from "@/app/components/UserProfileNav";
import { Bell, Menu, Plus, Search } from "lucide-react";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<{ role: string; full_name?: string | null } | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  /* Sidebar state */
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/profile/me");
        if (!response.ok) {
          setLoading(false);
          router.push("/admin/login");
          return;
        }

        const payload = await response.json();
        const profileData = payload.profile as { id: string; email?: string; role: string; full_name?: string | null } | undefined;

        if (!profileData || !["super_admin", "manager"].includes(profileData.role)) {
          setLoading(false);
          router.push("/admin/login?error=unauthorized");
          return;
        }

        setUser({ id: profileData.id, email: profileData.email });
        setProfile({ role: profileData.role, full_name: profileData.full_name ?? null });
        setLoading(false);
      } catch (error) {
        console.error("Auth check error:", error);
        setLoading(false);
        router.push("/admin/login");
      }
    };

    checkAuth();
  }, [router]);

  // Don't apply layout to login page
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] flex items-center justify-center">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-6 animate-pulse">
            <div className="absolute inset-0 rounded-2xl bg-[#1a73e8]/10"></div>
          </div>
          <p className="text-sm text-slate-500">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-[#FDFDFD] text-slate-900 flex overflow-hidden ${inter.className}`}>
      {/* Navigation Rail */}
      <AdminSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen relative">
        {/* Top Bar - Material Design 3 Style */}
        <header className="h-20 bg-white/70 backdrop-blur-xl border-b border-slate-100 flex items-center justify-between px-6 z-40 relative flex-shrink-0">
          <div className="flex items-center gap-4 flex-1">
            {/* Mobile Navigation Toggle */}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all"
            >
              <Menu size={20} strokeWidth={1.75} />
            </button>

            <h1 className="text-title-large text-on-surface font-bold hidden md:block">
              {pathname === "/admin" && "Menu Management"}
              {pathname === "/admin/dashboard" && "Dashboard"}
              {pathname === "/admin/shops" && "Shop Management"}
              {pathname === "/admin/test" && "System Test"}
              {pathname === "/admin/financial" && "Financial"}
              {pathname === "/admin/settings" && "Settings"}
              {pathname === "/admin/users" && "User Management"}
              {pathname === "/admin/logs" && "Audit Logs"}
              {pathname === "/admin/stock" && "Central Stock"}
              {pathname === "/admin/stock-requests" && "Stock Requests"}
              {pathname === "/admin/reports" && "Reports"}
            </h1>


          </div>

          <div className="flex items-center gap-3">
            <button className="p-2.5 text-slate-500 hover:bg-slate-100 rounded-xl transition-all relative">
              <Bell size={18} strokeWidth={1.75} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-[#1a73e8] rounded-full border-2 border-white" />
            </button>
            <div className="h-8 w-px bg-slate-100" />
            <UserProfileNav user={user} profile={profile} />
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto relative z-10 p-6 md:p-8 bg-[#FDFDFD]">
          {children}
        </main>
      </div>
    </div>
  );
}
