import { supabaseServer } from '@/lib/supabase/server';
import { canAccessAdmin, canAccessStore, hasPermission, type Permission, type PermissionsStructure } from './permissions';

export class UnauthorizedError extends Error {
    constructor(message: string = 'Unauthorized') {
        super(message);
        this.name = 'UnauthorizedError';
    }
}

export class ForbiddenError extends Error {
    constructor(message: string = 'Forbidden') {
        super(message);
        this.name = 'ForbiddenError';
    }
}

export interface UserSession {
    id: string;
    email: string;
    role: string;
    store_id: string | null;
    permissions: PermissionsStructure | null;
}

/**
 * Get current user session with profile data
 */
export async function getCurrentUser(): Promise<UserSession | null> {
    const supabase = await supabaseServer();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return null;

    const { data: profile } = await supabase
        .from('profiles')
        .select('role, store_id, permissions, email')
        .eq('id', user.id)
        .single();

    if (!profile) return null;

    return {
        id: user.id,
        email: profile.email || user.email || '',
        role: profile.role,
        store_id: profile.store_id,
        permissions: profile.permissions as PermissionsStructure | null,
    };
}

/**
 * Require user to be authenticated
 * Throws UnauthorizedError if not authenticated
 */
export async function requireAuth(): Promise<UserSession> {
    const user = await getCurrentUser();
    if (!user) {
        throw new UnauthorizedError('Authentication required');
    }
    return user;
}

/**
 * Require user to have admin access
 * Throws ForbiddenError if user doesn't have admin access
 */
export async function requireAdmin(): Promise<UserSession> {
    const user = await requireAuth();

    if (!canAccessAdmin(user.role, user.permissions)) {
        throw new ForbiddenError('Admin access required');
    }

    return user;
}

/**
 * Require user to have access to a specific store
 * Throws ForbiddenError if user doesn't have store access
 */
export async function requireStoreAccess(storeId: string): Promise<UserSession> {
    const user = await requireAuth();

    if (!canAccessStore(user.role, user.permissions, storeId, user.store_id)) {
        throw new ForbiddenError('Store access required');
    }

    return user;
}

/**
 * Require user to have a specific permission
 * Throws ForbiddenError if user doesn't have the permission
 */
export async function requirePermission(permission: Permission): Promise<UserSession> {
    const user = await requireAuth();

    if (!hasPermission(user.permissions, permission)) {
        throw new ForbiddenError(`Permission required: ${permission}`);
    }

    return user;
}

/**
 * Check if current user can manage another user (based on role hierarchy)
 */
export async function requireCanManageUser(targetUserId: string): Promise<UserSession> {
    const currentUser = await requireAuth();

    // Get target user's role
    const supabase = await supabaseServer();
    const { data: targetProfile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', targetUserId)
        .single();

    if (!targetProfile) {
        throw new ForbiddenError('Target user not found');
    }

    // Super admins can manage anyone
    if (currentUser.role === 'super_admin') {
        return currentUser;
    }

    // Managers can manage staff
    if (currentUser.role === 'manager' && targetProfile.role === 'staff') {
        return currentUser;
    }

    // Staff cannot manage anyone
    throw new ForbiddenError('Insufficient permissions to manage this user');
}

/**
 * Prevent user from performing action on themselves
 */
export async function requireNotSelf(targetUserId: string): Promise<UserSession> {
    const user = await requireAuth();

    if (user.id === targetUserId) {
        throw new ForbiddenError('Cannot perform this action on yourself');
    }

    return user;
}
