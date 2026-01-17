import type { PermissionsStructure } from './permissions';

export interface UserProfile {
    id: string;
    role: string;
    store_id: string | null;
    permissions: PermissionsStructure | null;
}

/**
 * Determine where to redirect user after login based on role and permissions
 */
export function getLoginRedirect(profile: UserProfile): string {
    const { role, store_id, permissions } = profile;

    // Super Admin always goes to admin panel
    if (role === 'super_admin') {
        return '/admin';
    }

    // If user has admin access permission, go to admin panel
    if (permissions?.admin_access) {
        return '/admin';
    }

    // Manager and Staff go to store management
    if (role === 'manager' || role === 'staff') {
        if (store_id) {
            return `/shop/manage?storeId=${store_id}`;
        } else {
            // No store assigned - show error or assignment page
            return '/admin/login?error=no_store_assigned';
        }
    }

    // Default fallback
    return '/admin/login';
}

/**
 * Check if redirect is needed based on current path and user profile
 */
export function shouldRedirect(
    currentPath: string,
    profile: UserProfile
): { shouldRedirect: boolean; redirectTo?: string } {
    const { role, permissions } = profile;

    // Check if user is trying to access admin panel
    if (currentPath.startsWith('/admin')) {
        // Super admins always allowed
        if (role === 'super_admin') {
            return { shouldRedirect: false };
        }

        // Others need explicit permission
        if (!permissions?.admin_access) {
            const redirectTo = getLoginRedirect(profile);
            return { shouldRedirect: true, redirectTo };
        }
    }

    return { shouldRedirect: false };
}
