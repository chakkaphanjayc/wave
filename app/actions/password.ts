"use server";

import { requireAuth } from "@/lib/auth/check-access";
import { logAudit, AUDIT_ACTIONS } from "@/lib/audit/logger";
import { getAdminClient } from "@/lib/supabase/admin";

export async function changeOwnPassword(newPassword: string) {
    try {
        const currentUser = await requireAuth();
        const supabase = getAdminClient();

        // Update password using admin client
        const { error } = await supabase.auth.admin.updateUserById(currentUser.id, {
            password: newPassword,
        });

        if (error) throw error;

        // Log password change
        await logAudit({
            userId: currentUser.id,
            userEmail: currentUser.email,
            action: AUDIT_ACTIONS.USER_PASSWORD_CHANGE,
            entityType: 'user',
            entityId: currentUser.id,
        });

        return { success: true };
    } catch (error: unknown) {
        console.error("Change Password Error:", error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        return { success: false, error: errorMessage };
    }
}
