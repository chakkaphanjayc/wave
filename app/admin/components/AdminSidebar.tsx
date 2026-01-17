"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  UtensilsCrossed,
  Store,
  Package,
  Users,
  Settings,
  FileBarChart2,
  ClipboardList,
  ArrowLeftRight,
  TestTube2,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  href?: string;
  children?: NavItem[];
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard size={18} strokeWidth={1.75} />,
    href: "/admin/dashboard",
  },
  {
    id: "shop-management",
    label: "Shop Management",
    icon: <UtensilsCrossed size={18} strokeWidth={1.75} />,
    children: [
      { id: "menu", label: "Menu", icon: <UtensilsCrossed size={16} strokeWidth={1.75} />, href: "/admin/menu" },
      { id: "shops", label: "Shops", icon: <Store size={16} strokeWidth={1.75} />, href: "/admin/shops" },
      { id: "system-test", label: "System Test", icon: <TestTube2 size={16} strokeWidth={1.75} />, href: "/admin/test" },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    icon: <FileBarChart2 size={18} strokeWidth={1.75} />,
    href: "/admin/reports",
  },
  {
    id: "stock",
    label: "Stock",
    icon: <Package size={18} strokeWidth={1.75} />,
    children: [
      { id: "central-stock", label: "Central Stock", icon: <Package size={16} strokeWidth={1.75} />, href: "/admin/stock" },
      { id: "stock-requests", label: "Stock Requests", icon: <ArrowLeftRight size={16} strokeWidth={1.75} />, href: "/admin/stock-requests" },
    ],
  },
  {
    id: "financial",
    label: "Financial",
    icon: <FileBarChart2 size={18} strokeWidth={1.75} />,
    href: "/admin/financial",
  },
  {
    id: "settings",
    label: "Settings",
    icon: <Settings size={18} strokeWidth={1.75} />,
    href: "/admin/settings",
  },
  {
    id: "users",
    label: "User Management",
    icon: <Users size={18} strokeWidth={1.75} />,
    href: "/admin/users",
  },
  {
    id: "logs",
    label: "Audit Logs",
    icon: <ClipboardList size={18} strokeWidth={1.75} />,
    href: "/admin/logs",
  },
];

interface AdminSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function AdminSidebar({ isOpen = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const [expandedSections, setExpandedSections] = useState<string[]>(["shop-management","stock"]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]
    );
  };

  const isActive = (href?: string, children?: NavItem[]) => {
    const path = pathname || '';
    if (href) {
      return path === href || (href !== "/admin" && path.startsWith(href));
    }
    if (children) {
      return children.some((child) => path === child.href);
    }
    return false;
  };

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        onClick={onClose}
      />
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white text-slate-800 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        {/* Logo */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#1a73e8] rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
              <div className="w-4 h-4 bg-white rounded-sm rotate-45" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-800">
              Wave<span className="text-[#1a73e8]">Admin</span>
            </span>
          </div>
          {/* Close button for mobile */}
          <button
            onClick={onClose}
            className="lg:hidden p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const hasChildren = item.children && item.children.length > 0;
              const expanded = expandedSections.includes(item.id);
              const active = isActive(item.href, item.children);

              return (
                <li key={item.id}>
                  {hasChildren ? (
                    <>
                      {/* Parent with children */}
                      <button
                        onClick={() => toggleSection(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-full transition-all duration-200 group ${active
                          ? "bg-[#1a73e8]/10 text-[#1a73e8]"
                          : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`${active ? "text-[#1a73e8]" : "text-slate-400 group-hover:text-slate-600"}`}>
                            {item.icon}
                          </span>
                          <span className="text-[13px] font-semibold tracking-tight">{item.label}</span>
                        </div>
                        <ChevronRight
                          size={16}
                          strokeWidth={1.75}
                          className={`transition-transform duration-200 ${expanded ? "rotate-90" : ""} ${active ? "text-[#1a73e8]" : "text-slate-400"
                            }`}
                        />
                      </button>

                      {/* Children */}
                      {expanded && item.children && (
                        <ul className="mt-1 ml-5 space-y-0.5 border-l border-slate-200">
                          {item.children.map((child) => {
                            const childActive = pathname === child.href;
                            return (
                              <li key={child.id}>
                                <Link
                                  href={child.href!}
                                  onClick={onClose} // Constructively close sidebar on mobile nav
                                  className={`flex items-center gap-3 px-3 py-2 ml-3 rounded-full text-sm transition-all duration-200 ${childActive
                                    ? "bg-[#1a73e8] text-white font-semibold"
                                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                    }`}
                                >
                                  <span>{child.icon}</span>
                                  <span>{child.label}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </>
                  ) : (
                    /* Single item without children */
                    <Link
                      href={item.href!}
                      onClick={onClose} // Constructively close sidebar on mobile nav
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-full transition-all duration-200 group ${active
                        ? "bg-[#1a73e8]/10 text-[#1a73e8]"
                        : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        }`}
                    >
                      <span className={`${active ? "text-[#1a73e8]" : "text-slate-400 group-hover:text-slate-600"}`}>
                        {item.icon}
                      </span>
                      <span className="text-[13px] font-semibold tracking-tight">{item.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100">
          <div className="text-[10px] text-slate-400 text-center uppercase tracking-widest font-semibold">
            Wave System v1.0
          </div>
        </div>
      </aside>
    </>
  );
}
