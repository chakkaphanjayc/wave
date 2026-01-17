import { getAdminClient } from '@/lib/supabase/admin';

export interface AuditLogParams {
    userId?: string;
    userEmail?: string;
    storeId?: string;
    action: string;
    entityType?: string;
    entityId?: string;
    changes?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
}

/**
 * Log an audit event to the database
 * Uses admin client to bypass RLS
 */
export async function logAudit(params: AuditLogParams): Promise<void> {
    try {
        const supabase = getAdminClient();

        const { error } = await supabase.from('audit_logs').insert({
            user_id: params.userId || null,
            user_email: params.userEmail || null,
            store_id: params.storeId || null,
            action: params.action,
            entity_type: params.entityType || null,
            entity_id: params.entityId || null,
            changes: params.changes || null,
            ip_address: params.ipAddress || null,
            user_agent: params.userAgent || null,
        });

        if (error) {
            console.error('Failed to log audit event:', error);
            // Don't throw - audit logging should not break the main flow
        }
    } catch (error) {
        console.error('Audit logging error:', error);
        // Silently fail - audit logging is important but not critical
    }
}

/**
 * Helper to get user info from request headers (for server actions)
 */
export function getUserInfoFromHeaders(headers?: Headers): {
    ipAddress?: string;
    userAgent?: string;
} {
    if (!headers) return {};

    return {
        ipAddress: headers.get('x-forwarded-for') || headers.get('x-real-ip') || undefined,
        userAgent: headers.get('user-agent') || undefined,
    };
}

// Common audit action constants
export const AUDIT_ACTIONS = {
    // User actions
    USER_CREATE: 'user.create',
    USER_UPDATE: 'user.update',
    USER_DELETE: 'user.delete',
    USER_ROLE_CHANGE: 'user.role_change',
    USER_PERMISSION_CHANGE: 'user.permission_change',
    USER_PASSWORD_CHANGE: 'user.password_change',

    // Store actions
    STORE_CREATE: 'store.create',
    STORE_UPDATE: 'store.update',
    STORE_DELETE: 'store.delete',

    // Stock actions
    STOCK_CREATE: 'stock.create',
    STOCK_UPDATE: 'stock.update',
    STOCK_DELETE: 'stock.delete',
    STOCK_LEVEL_UPDATE: 'stock.stock_update',

    // Order actions
    ORDER_CREATE: 'order.create',
    ORDER_UPDATE: 'order.update',
    ORDER_CANCEL: 'order.cancel',
    ORDER_STATUS_CHANGE: 'order.status_change',

    // Menu actions
    CATEGORY_CREATE: 'category.create',
    CATEGORY_UPDATE: 'category.update',
    CATEGORY_DELETE: 'category.delete',
    PRODUCT_CREATE: 'product.create',
    PRODUCT_UPDATE: 'product.update',
    PRODUCT_DELETE: 'product.delete',

    // Promotion actions
    PROMOTION_CREATE: 'promotion.create',
    PROMOTION_UPDATE: 'promotion.update',
    PROMOTION_DELETE: 'promotion.delete',

    // Auth actions
    LOGIN_SUCCESS: 'auth.login_success',
    LOGIN_FAILED: 'auth.login_failed',
    LOGOUT: 'auth.logout',
} as const;

/**
 * Create a diff object for audit logging
 */
export function createChangeDiff(before: Record<string, unknown> | null, after: Record<string, unknown> | null): Record<string, unknown> {
    const changes: Record<string, Record<string, unknown>> = {
        before: {},
        after: {},
    };

    // Get all unique keys from both objects
    const allKeys = new Set([
        ...Object.keys(before || {}),
        ...Object.keys(after || {}),
    ]);

    allKeys.forEach(key => {
        const beforeVal = before?.[key];
        const afterVal = after?.[key];

        // Only include if values are different
        if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
            changes.before[key] = beforeVal;
            changes.after[key] = afterVal;
        }
    });

    return changes;
}
