"use client";

import { useState } from "react";
import { IconShield, IconCheck, IconX } from "@tabler/icons-react";
import type { PermissionsStructure } from "@/lib/auth/permissions";
import { DEFAULT_PERMISSIONS, getEffectivePermissions } from "@/lib/auth/permissions";

interface PermissionsEditorProps {
    userId: string;
    currentRole: string;
    currentPermissions: PermissionsStructure | null;
    onSave: (permissions: PermissionsStructure) => Promise<void>;
    isSuperAdmin: boolean;
}

export function PermissionsEditor({
    userId,
    currentRole,
    currentPermissions,
    onSave,
    isSuperAdmin,
}: PermissionsEditorProps) {
    const [permissions, setPermissions] = useState<PermissionsStructure>(
        getEffectivePermissions(currentRole, currentPermissions)
    );
    const [saving, setSaving] = useState(false);

    const handleToggle = (key: keyof PermissionsStructure | string) => {
        if (key === "admin_access") {
            setPermissions({
                ...permissions,
                admin_access: !permissions.admin_access,
            });
        } else {
            // Handle nested store_features permissions
            const featureKey = key as keyof PermissionsStructure["store_features"];
            setPermissions({
                ...permissions,
                store_features: {
                    ...(permissions.store_features || {}),
                    [featureKey]: !permissions.store_features?.[featureKey],
                },
            });
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await onSave(permissions);
        } finally {
            setSaving(false);
        }
    };

    const handleCopyFromRole = (role: string) => {
        const rolePermissions = DEFAULT_PERMISSIONS[role] || DEFAULT_PERMISSIONS.staff;
        setPermissions(rolePermissions);
    };

    if (!isSuperAdmin) {
        return (
            <div className="p-6 text-center text-text-secondary">
                <IconShield size={48} className="mx-auto mb-2 opacity-50" />
                <p>Only Super Admins can edit permissions</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Quick Presets */}
            <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                <h4 className="font-semibold text-text-primary mb-3 flex items-center gap-2">
                    <IconShield size={18} />
                    Quick Presets
                </h4>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => handleCopyFromRole("super_admin")}
                        className="px-4 py-2 bg-coral/10 text-coral border border-coral/30 rounded-lg hover:bg-coral/20 transition-all text-sm font-medium"
                    >
                        Copy from Super Admin
                    </button>
                    <button
                        onClick={() => handleCopyFromRole("manager")}
                        className="px-4 py-2 bg-ocean-primary/10 text-ocean-primary border border-ocean-primary/30 rounded-lg hover:bg-ocean-primary/20 transition-all text-sm font-medium"
                    >
                        Copy from Manager
                    </button>
                    <button
                        onClick={() => handleCopyFromRole("staff")}
                        className="px-4 py-2 bg-wave-teal/10 text-wave-teal border border-wave-teal/30 rounded-lg hover:bg-wave-teal/20 transition-all text-sm font-medium"
                    >
                        Copy from Staff
                    </button>
                </div>
            </div>

            {/* Admin Access */}
            <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                <h4 className="font-semibold text-text-primary mb-3">System Access</h4>
                <PermissionToggle
                    label="Admin Panel Access"
                    description="Can access the admin panel and system settings"
                    enabled={permissions.admin_access}
                    onToggle={() => handleToggle("admin_access")}
                    highlight
                />
            </div>

            {/* Store Features */}
            <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                <h4 className="font-semibold text-text-primary mb-3">Store Features</h4>
                <div className="space-y-3">
                    <PermissionToggle
                        label="View Orders"
                        description="Can view order list and details"
                        enabled={permissions.store_features.view_orders}
                        onToggle={() => handleToggle("view_orders")}
                    />
                    <PermissionToggle
                        label="Manage Orders"
                        description="Can accept, reject, and update order status"
                        enabled={permissions.store_features.manage_orders}
                        onToggle={() => handleToggle("manage_orders")}
                    />
                    <PermissionToggle
                        label="View Inventory"
                        description="Can view inventory and stock levels"
                        enabled={permissions.store_features.view_inventory ?? false}
                        onToggle={() => handleToggle("view_inventory")}
                    />
                    <PermissionToggle
                        label="Manage Inventory"
                        description="Can update stock levels and manage inventory"
                        enabled={permissions.store_features.manage_inventory ?? false}
                        onToggle={() => handleToggle("manage_inventory")}
                    />
                    <PermissionToggle
                        label="View Menu"
                        description="Can view products and categories"
                        enabled={permissions.store_features.view_menu}
                        onToggle={() => handleToggle("view_menu")}
                    />
                    <PermissionToggle
                        label="Manage Menu"
                        description="Can add, edit, and delete products and categories"
                        enabled={permissions.store_features.manage_menu}
                        onToggle={() => handleToggle("manage_menu")}
                    />
                    <PermissionToggle
                        label="View Staff"
                        description="Can view staff list and information"
                        enabled={permissions.store_features.view_staff}
                        onToggle={() => handleToggle("view_staff")}
                    />
                    <PermissionToggle
                        label="Manage Staff"
                        description="Can edit staff permissions and assignments"
                        enabled={permissions.store_features.manage_staff}
                        onToggle={() => handleToggle("manage_staff")}
                    />
                    <PermissionToggle
                        label="View Reports"
                        description="Can access sales reports and analytics"
                        enabled={permissions.store_features?.view_reports ?? false}
                        onToggle={() => handleToggle("view_reports")}
                    />
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end gap-3">
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="px-6 py-3 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:shadow-lg transition-all font-semibold disabled:opacity-50"
                >
                    {saving ? "Saving..." : "Save Permissions"}
                </button>
            </div>
        </div>
    );
}

interface PermissionToggleProps {
    label: string;
    description: string;
    enabled: boolean;
    onToggle: () => void;
    highlight?: boolean;
}

function PermissionToggle({
    label,
    description,
    enabled,
    onToggle,
    highlight = false,
}: PermissionToggleProps) {
    return (
        <div
            className={`flex items-center justify-between p-3 rounded-lg transition-all ${highlight
                ? "bg-ocean-primary/5 border border-ocean-primary/20"
                : "bg-white/40 hover:bg-white/60"
                }`}
        >
            <div className="flex-1">
                <div className="font-medium text-text-primary text-sm">{label}</div>
                <div className="text-xs text-text-secondary mt-0.5">{description}</div>
            </div>
            <button
                onClick={onToggle}
                className={`relative w-12 h-6 rounded-full transition-all ${enabled ? "bg-emerald-500" : "bg-gray-300"
                    }`}
            >
                <div
                    className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-md transition-all flex items-center justify-center ${enabled ? "left-6" : "left-0.5"
                        }`}
                >
                    {enabled ? (
                        <IconCheck size={12} className="text-emerald-600" />
                    ) : (
                        <IconX size={12} className="text-gray-400" />
                    )}
                </div>
            </button>
        </div>
    );
}
