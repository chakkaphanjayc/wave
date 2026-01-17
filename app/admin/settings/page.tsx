"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { IconBell, IconPalette, IconLanguage, IconShield, IconDatabase } from "@tabler/icons-react";
import { useSettings } from "@/lib/contexts/SettingsContext";
import { toast } from "sonner";

export default function SettingsPage() {
  const { settings, updateSettings, updateNotification } = useSettings();

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-semibold text-text-primary mb-2">System Settings</h2>
        <p className="text-text-secondary">Configure website settings and preferences</p>
      </div>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* General Settings */}
        <div className="glass-card rounded-2xl p-6 border border-ocean-primary/20">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-ocean-foam rounded-xl flex items-center justify-center text-ocean-primary">
              <IconPalette size={20} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary">Appearance</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-text-secondary">Theme Mode</span>
              <select 
                value={settings.themeMode}
                onChange={(e) => updateSettings({ themeMode: e.target.value as any })}
                className="px-3 py-1.5 border border-ocean-primary/30 rounded-lg text-sm bg-white/50 backdrop-blur-sm"
              >
                <option value="light">Light Ocean</option>
                <option value="dark">Dark Ocean</option>
                <option value="auto">Auto</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-text-secondary">Accent Color</span>
              <div className="flex gap-2">
                <button 
                  onClick={() => updateSettings({ accentColor: "ocean" })}
                  className={`w-8 h-8 bg-[#0077b6] rounded-lg border-2 transition-all ${settings.accentColor === "ocean" ? "border-text-primary scale-110" : "border-transparent"}`}
                ></button>
                <button 
                  onClick={() => updateSettings({ accentColor: "teal" })}
                  className={`w-8 h-8 bg-[#008c9e] rounded-lg border-2 transition-all ${settings.accentColor === "teal" ? "border-text-primary scale-110" : "border-transparent"}`}
                ></button>
                <button 
                  onClick={() => updateSettings({ accentColor: "coral" })}
                  className={`w-8 h-8 bg-[#ff6b6b] rounded-lg border-2 transition-all ${settings.accentColor === "coral" ? "border-text-primary scale-110" : "border-transparent"}`}
                ></button>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="glass-card rounded-2xl p-6 border border-ocean-primary/20">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-ocean-foam rounded-xl flex items-center justify-center text-ocean-primary">
              <IconBell size={20} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary">Notifications</h3>
          </div>
          <div className="space-y-3">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-text-secondary">Email Notifications</span>
              <input 
                type="checkbox" 
                checked={settings.notifications.email}
                onChange={(e) => updateNotification("email", e.target.checked)}
                className="w-4 h-4 text-ocean-primary rounded" 
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-text-secondary">Order Alerts</span>
              <input 
                type="checkbox" 
                checked={settings.notifications.orders}
                onChange={(e) => updateNotification("orders", e.target.checked)}
                className="w-4 h-4 text-ocean-primary rounded" 
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-text-secondary">Low Stock Warnings</span>
              <input 
                type="checkbox" 
                checked={settings.notifications.stock}
                onChange={(e) => updateNotification("stock", e.target.checked)}
                className="w-4 h-4 text-ocean-primary rounded" 
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-text-secondary">System Updates</span>
              <input 
                type="checkbox" 
                checked={settings.notifications.system}
                onChange={(e) => updateNotification("system", e.target.checked)}
                className="w-4 h-4 text-ocean-primary rounded" 
              />
            </label>
          </div>
        </div>

        {/* Localization */}
        <div className="glass-card rounded-2xl p-6 border border-ocean-primary/20">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-ocean-foam rounded-xl flex items-center justify-center text-ocean-primary">
              <IconLanguage size={20} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary">Localization</h3>
          </div>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-text-secondary block mb-2">Default Language</label>
              <select 
                value={settings.language}
                onChange={(e) => updateSettings({ language: e.target.value as any })}
                className="w-full px-3 py-2 border border-ocean-primary/30 rounded-lg bg-white/50 backdrop-blur-sm"
              >
                <option value="th">Thai (ไทย)</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-text-secondary block mb-2">Currency</label>
              <select 
                value={settings.currency}
                onChange={(e) => updateSettings({ currency: e.target.value as any })}
                className="w-full px-3 py-2 border border-ocean-primary/30 rounded-lg bg-white/50 backdrop-blur-sm"
              >
                <option value="THB">THB (฿)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Security */}
        <div className="glass-card rounded-2xl p-6 border border-ocean-primary/20">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-ocean-foam rounded-xl flex items-center justify-center text-ocean-primary">
              <IconShield size={20} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary">Security</h3>
          </div>
          <div className="space-y-3">
            <button className="w-full px-4 py-2 border border-ocean-primary/30 text-text-primary rounded-lg hover:bg-ocean-foam transition-all text-sm text-left">
              Change Password
            </button>
            <button className="w-full px-4 py-2 border border-ocean-primary/30 text-text-primary rounded-lg hover:bg-ocean-foam transition-all text-sm text-left">
              Two-Factor Authentication
            </button>
            <button className="w-full px-4 py-2 border border-ocean-primary/30 text-text-primary rounded-lg hover:bg-ocean-foam transition-all text-sm text-left">
              Session Management
            </button>
          </div>
        </div>
      </div>

      {/* Database Backup */}
      <div className="mt-6 glass-card rounded-2xl p-6 border border-ocean-primary/20">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-ocean-foam rounded-xl flex items-center justify-center text-ocean-primary">
            <IconDatabase size={20} />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-text-primary">Database & Backup</h3>
            <p className="text-sm text-text-secondary">Last backup: 2 hours ago</p>
          </div>
          <button className="px-4 py-2 bg-ocean-primary text-white rounded-lg hover:bg-ocean-light transition-all">
            Backup Now
          </button>
        </div>
      </div>

      {/* Coming Soon Badge */}
      <div className="mt-8 p-4 bg-ocean-foam/50 border border-ocean-primary/20 rounded-xl text-center">
        <p className="text-text-secondary">
          <span className="font-semibold text-ocean-primary">Coming Soon:</span> Advanced security settings, API configuration, and integrations
        </p>
      </div>
    </div>
  );
}
