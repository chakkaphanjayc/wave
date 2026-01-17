// Permission constants and types
export const PERMISSIONS = {
    // Admin panel access
    ADMIN_ACCESS: 'admin_access',

    // Store features
    VIEW_ORDERS: 'store_features.view_orders',
    MANAGE_ORDERS: 'store_features.manage_orders',
    VIEW_STOCK: 'store_features.view_stock',
    MANAGE_STOCK: 'store_features.manage_stock',
    VIEW_MENU: 'store_features.view_menu',
    MANAGE_MENU: 'store_features.manage_menu',
    VIEW_STAFF: 'store_features.view_staff',
    MANAGE_STAFF: 'store_features.manage_staff',
    VIEW_REPORTS: 'store_features.view_reports',
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

export interface PermissionsStructure {
    admin_access: boolean;
    store_features: {
        view_orders: boolean;
        manage_orders: boolean;
        view_stock: boolean;
        manage_stock: boolean;
        view_menu: boolean;
        manage_menu: boolean;
        view_staff: boolean;
        manage_staff: boolean;
        view_reports: boolean;
        view_inventory?: boolean;
        manage_inventory?: boolean;
    };
}

export const DEFAULT_PERMISSIONS: Record<string, PermissionsStructure> = {
    super_admin: {
        admin_access: true,
        store_features: {
            view_orders: true,
            manage_orders: true,
            view_stock: true,
            manage_stock: true,
            view_menu: true,
            manage_menu: true,
            view_staff: true,
            manage_staff: true,
            view_reports: true,
        },
    },
    manager: {
        admin_access: false,
        store_features: {
            view_orders: true,
            manage_orders: true,
            view_stock: true,
            manage_stock: true,
            view_menu: true,
            manage_menu: true,
            view_staff: true,
            manage_staff: true,
            view_reports: true,
        },
    },
    staff: {
        admin_access: false,
        store_features: {
            view_orders: true,
            manage_orders: false,
            view_stock: true,
            manage_stock: false,
            view_menu: true,
            manage_menu: false,
            view_staff: true,
            manage_staff: false,
            view_reports: false,
        },
    },
};

/**
 * Check if user has a specific permission
 */
export function hasPermission(
    permissions: PermissionsStructure | null | undefined,
    permission: Permission
): boolean {
    if (!permissions) return false;

    // Handle nested permissions (e.g., "store_features.view_orders")
    const parts = permission.split('.');

    if (parts.length === 1) {
        // Top-level permission (e.g., "admin_access")
        return permissions[parts[0] as keyof PermissionsStructure] === true;
    } else if (parts.length === 2) {
        // Nested permission (e.g., "store_features.view_orders")
        const [category, feature] = parts;
        const categoryPerms = permissions[category as keyof PermissionsStructure] as Record<string, boolean>;
        if (typeof categoryPerms === 'object' && categoryPerms !== null) {
            return categoryPerms[feature] === true;
        }
    }

    return false;
}

/**
 * Check if user can access admin panel
 */
export function canAccessAdmin(
    role: string,
    permissions: PermissionsStructure | null | undefined
): boolean {
    // Super admins always have access
    if (role === 'super_admin') return true;

    // Others need explicit permission
    return hasPermission(permissions, PERMISSIONS.ADMIN_ACCESS);
}

/**
 * Check if user can access store features
 */
export function canAccessStore(
    role: string,
    permissions: PermissionsStructure | null | undefined,
    storeId: string | null | undefined,
    userStoreId: string | null | undefined
): boolean {
    // Super admins can access any store
    if (role === 'super_admin') return true;

    // User must be assigned to the store
    if (!userStoreId || userStoreId !== storeId) return false;

    // Check if they have any store feature permissions
    if (!permissions?.store_features) return false;

    const storePerms = permissions.store_features;
    return Object.values(storePerms).some(perm => perm === true);
}

/**
 * Check if user has any manage permission (not just view)
 */
export function hasAnyManagePermission(
    permissions: PermissionsStructure | null | undefined
): boolean {
    if (!permissions?.store_features) return false;

    const storePerms = permissions.store_features;
    return (
        storePerms.manage_orders ||
        storePerms.manage_inventory ||
        storePerms.manage_menu ||
        storePerms.manage_staff
    );
}

/**
 * Get user's effective permissions (merge role defaults with custom permissions)
 */
export function getEffectivePermissions(
    role: string,
    customPermissions: PermissionsStructure | null | undefined
): PermissionsStructure {
    const roleDefaults = DEFAULT_PERMISSIONS[role] || DEFAULT_PERMISSIONS.staff;

    if (!customPermissions) {
        return roleDefaults;
    }

    // Merge custom permissions with role defaults
    return {
        admin_access: customPermissions.admin_access ?? roleDefaults.admin_access,
        store_features: {
            view_orders: customPermissions.store_features?.view_orders ?? roleDefaults.store_features.view_orders,
            manage_orders: customPermissions.store_features?.manage_orders ?? roleDefaults.store_features.manage_orders,
            view_stock: customPermissions.store_features?.view_stock ?? roleDefaults.store_features.view_stock,
            manage_stock: customPermissions.store_features?.manage_stock ?? roleDefaults.store_features.manage_stock,
            view_inventory: customPermissions.store_features?.view_inventory ?? false,
            manage_inventory: customPermissions.store_features?.manage_inventory ?? false,
            view_menu: customPermissions.store_features?.view_menu ?? roleDefaults.store_features.view_menu,
            manage_menu: customPermissions.store_features?.manage_menu ?? roleDefaults.store_features.manage_menu,
            view_staff: customPermissions.store_features?.view_staff ?? roleDefaults.store_features.view_staff,
            manage_staff: customPermissions.store_features?.manage_staff ?? roleDefaults.store_features.manage_staff,
            view_reports: customPermissions.store_features?.view_reports ?? roleDefaults.store_features.view_reports,
        },
    };
}

/**
 * Check role hierarchy (for preventing lower roles from editing higher roles)
 */
export function canManageUser(
    currentUserRole: string,
    targetUserRole: string
): boolean {
    const roleHierarchy: Record<string, number> = {
        super_admin: 3,
        manager: 2,
        staff: 1,
    };

    const currentLevel = roleHierarchy[currentUserRole] || 0;
    const targetLevel = roleHierarchy[targetUserRole] || 0;

    // Can only manage users at lower hierarchy level
    return currentLevel > targetLevel;
}
