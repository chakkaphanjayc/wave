"use server";

import { getAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { logAudit, AUDIT_ACTIONS, createChangeDiff } from "@/lib/audit/logger";
import { requireAdmin, requireCanManageUser, requireNotSelf } from "@/lib/auth/check-access";
import { DEFAULT_PERMISSIONS } from "@/lib/auth/permissions";

export async function createUser(data: {
    email: string;
    password: string;
    fullName: string;
    role: "super_admin" | "manager" | "staff";
    storeId?: string;
}) {
    try {
        // Check permissions
        const currentUser = await requireAdmin();

        const supabase = getAdminClient();

        // 1. Create auth user
        const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
            email: data.email,
            password: data.password,
            email_confirm: true,
            user_metadata: {
                full_name: data.fullName,
            },
        });

        if (authError) throw authError;
        if (!authUser.user) throw new Error("Failed to create user");

        // 2. Get default permissions for role
        const defaultPermissions = DEFAULT_PERMISSIONS[data.role] || DEFAULT_PERMISSIONS.staff;

        // 3. Upsert profile with permissions
        const { error: profileError } = await supabase
            .from("profiles")
            .upsert({
                id: authUser.user.id,
                email: data.email,
                full_name: data.fullName,
                role: data.role,
                store_id: data.storeId || null,
                is_active: true,
                permissions: defaultPermissions,
            })
            .select()
            .single();

        if (profileError) throw profileError;

        // 4. Log audit event
        await logAudit({
            userId: currentUser.id,
            userEmail: currentUser.email,
            action: AUDIT_ACTIONS.USER_CREATE,
            entityType: 'user',
            entityId: authUser.user.id,
            changes: {
                created: {
                    email: data.email,
                    full_name: data.fullName,
                    role: data.role,
                    store_id: data.storeId,
                },
            },
        });

        revalidatePath("/admin/users");
        return { success: true, user: authUser.user };
    } catch (error: any) {
        console.error("Create User Error:", error);
        return { success: false, error: error.message };
    }
}

export async function updateUser(userId: string, data: {
    fullName?: string;
    role?: "super_admin" | "manager" | "staff";
    storeId?: string;
    password?: string;
    permissions?: any;
}) {
    try {
        // Check permissions
        const currentUser = await requireCanManageUser(userId);

        const supabase = getAdminClient();

        // Get current user data for audit log
        const { data: beforeData } = await supabase
            .from("profiles")
            .select("full_name, role, store_id, permissions")
            .eq("id", userId)
            .single();

        // 1. Update Auth (if password provided)
        if (data.password) {
            const { error: authError } = await supabase.auth.admin.updateUserById(userId, {
                password: data.password,
            });
            if (authError) throw authError;

            // Log password change
            await logAudit({
                userId: currentUser.id,
                userEmail: currentUser.email,
                action: AUDIT_ACTIONS.USER_PASSWORD_CHANGE,
                entityType: 'user',
                entityId: userId,
            });
        }

        // 2. Update Profile
        const profileUpdates: any = {};
        if (data.fullName !== undefined) profileUpdates.full_name = data.fullName;
        if (data.role !== undefined) profileUpdates.role = data.role;
        if (data.storeId !== undefined) profileUpdates.store_id = data.storeId === "null" || !data.storeId ? null : data.storeId;
        if (data.permissions !== undefined) profileUpdates.permissions = data.permissions;

        if (Object.keys(profileUpdates).length > 0) {
            const { error: profileError } = await supabase
                .from("profiles")
                .update(profileUpdates)
                .eq("id", userId);

            if (profileError) throw profileError;

            // Determine audit action type
            let auditAction: string = AUDIT_ACTIONS.USER_UPDATE;
            if (data.role && data.role !== beforeData?.role) {
                auditAction = AUDIT_ACTIONS.USER_ROLE_CHANGE;
            } else if (data.permissions) {
                auditAction = AUDIT_ACTIONS.USER_PERMISSION_CHANGE;
            }

            // Log audit event
            await logAudit({
                userId: currentUser.id,
                userEmail: currentUser.email,
                action: auditAction,
                entityType: 'user',
                entityId: userId,
                changes: createChangeDiff(beforeData, { ...beforeData, ...profileUpdates }),
            });
        }

        revalidatePath("/admin/users");
        return { success: true };
    } catch (error: any) {
        console.error("Update User Error:", error);
        return { success: false, error: error.message };
    }
}

export async function deleteUser(userId: string) {
    try {
        // Check permissions - cannot delete self
        await requireNotSelf(userId);
        const currentUser = await requireCanManageUser(userId);

        const supabase = getAdminClient();

        // Get user data for audit log
        const { data: userData } = await supabase
            .from("profiles")
            .select("email, full_name, role")
            .eq("id", userId)
            .single();

        const { error } = await supabase.auth.admin.deleteUser(userId);
        if (error) throw error;

        // Log audit event
        await logAudit({
            userId: currentUser.id,
            userEmail: currentUser.email,
            action: AUDIT_ACTIONS.USER_DELETE,
            entityType: 'user',
            entityId: userId,
            changes: {
                deleted: userData,
            },
        });

        revalidatePath("/admin/users");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}
