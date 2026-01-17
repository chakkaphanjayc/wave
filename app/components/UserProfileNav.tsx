"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    IconSettings,
    IconLogout,
    IconChevronDown,
    IconUserCircle
} from "@tabler/icons-react";

interface UserProfileNavProps {
    user: {
        email?: string;
        id: string;
    } | null;
    profile: {
        role: string;
        full_name?: string | null;
    } | null;
}

export function UserProfileNav({ user, profile }: UserProfileNavProps) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const router = useRouter();

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleLogout = async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.refresh();
        router.push("/admin/login");
    };

    if (!user) return null;

    const initials = profile?.full_name
        ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
        : user.email?.[0].toUpperCase() || "?";

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-3 p-1 rounded-[20px] hover:bg-slate-100/80 transition-all group border border-transparent hover:border-slate-200"
            >
                <div className="w-10 h-10 rounded-[14px] bg-ocean-primary flex items-center justify-center text-white font-bold text-sm shadow-md transition-transform group-hover:scale-105">
                    {initials}
                </div>
                <div className="text-left hidden lg:block pr-1">
                    <div className="text-sm font-bold text-slate-900 leading-none">
                        {profile?.full_name || user.email?.split('@')[0]}
                    </div>
                    <div className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mt-1">
                        {profile?.role?.replace('_', ' ')}
                    </div>
                </div>
                <IconChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform duration-300 mr-2 ${isOpen ? "rotate-180" : ""}`}
                />
            </button>

            {/* Dropdown Menu - M3 Style */}
            {isOpen && (
                <div className="absolute right-0 mt-3 w-64 bg-white rounded-[28px] py-4 z-[100] animate-in fade-in zoom-in-95 duration-200 origin-top-right ring-1 ring-slate-200 shadow-[var(--m3-elevation-3)]">
                    <div className="px-6 py-3 border-b border-slate-100 mb-2">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-1">Signed in as</p>
                        <p className="text-sm font-bold text-slate-900 truncate">{user.email}</p>
                    </div>

                    <div className="px-2 space-y-1">
                        <Link
                            href="/profile"
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-ocean-foam/50 hover:text-ocean-primary transition-all rounded-[18px]"
                        >
                            <IconUserCircle size={22} className="text-slate-400 group-hover:text-ocean-primary" />
                            <span className="font-bold">My Profile</span>
                        </Link>

                        <Link
                            href="/admin/settings"
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-ocean-foam/50 hover:text-ocean-primary transition-all rounded-[18px]"
                        >
                            <IconSettings size={22} className="text-slate-400 group-hover:text-ocean-primary" />
                            <span className="font-bold">Settings</span>
                        </Link>
                    </div>

                    <div className="h-px bg-slate-100 my-3 mx-6"></div>

                    <div className="px-2">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-rose-600 hover:bg-rose-50 transition-all rounded-[18px]"
                        >
                            <IconLogout size={22} />
                            <span className="font-bold">Log out</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
