"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-26
///   Updated: 2026-01-16 (Separated Menu Management)
///-----------------------------------------------------------------
import { useState } from "react";
import Link from "next/link";
import { ChefHat } from "lucide-react";

export default function AdminDashboard() {
  const [loading] = useState(false);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-wave-animate animate-pulse shadow-lg" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FDFDFD] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <header className="bg-white rounded-[28px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-slate-500 mt-1">Manage your store settings and operations</p>
        </header>

        {/* Content Area */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Menu Management Card */}
          <Link
            href="/admin/menu"
            className="block bg-white rounded-[28px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-[0_12px_40px_rgb(26,115,232,0.12)] transition-all group"
          >
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 bg-[#1a73e8]/10 rounded-2xl flex items-center justify-center flex-shrink-0 group-hover:bg-[#1a73e8]/20 transition-colors">
                <ChefHat size={26} strokeWidth={1.75} className="text-[#1a73e8]" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold text-slate-900 group-hover:text-[#1a73e8] transition-colors mb-2">
                  Menu Management
                </h2>
                <p className="text-sm text-slate-600 mb-3">Manage products, categories, and ingredients</p>
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2 py-1 bg-ocean-primary/10 text-ocean-primary rounded-full text-[10px] font-semibold">
                    Products
                  </span>
                  <span className="px-2 py-1 bg-ocean-primary/10 text-ocean-primary rounded-full text-[10px] font-semibold">
                    Categories
                  </span>
                  <span className="px-2 py-1 bg-ocean-primary/10 text-ocean-primary rounded-full text-[10px] font-semibold">
                    Ingredients
                  </span>
                </div>
              </div>
            </div>
          </Link>
          {/* Add more dashboard cards here */}
        </div>
      </div>
    </main>
  );
}
