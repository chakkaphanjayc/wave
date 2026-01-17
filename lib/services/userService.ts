///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import {
  requireAdmin,
  requireCanManageUser,
  requireNotSelf,
  type UserSession,
} from "@/lib/auth/check-access";
import {
  getEffectivePermissions,
  type PermissionsStructure,
} from "@/lib/auth/permissions";

export type UserRole = "super_admin" | "manager" | "staff";

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  store_id: string | null;
  permissions: PermissionsStructure | null;
  is_active: boolean | null;
  last_active: string | null;
  created_at: string | null;
}

export interface UserService {
  listUsers(): Promise<UserProfile[]>;
  getUserById(userId: string): Promise<UserProfile | null>;
  updateUserRole(userId: string, role: UserRole, permissions?: PermissionsStructure | null, storeId?: string | null): Promise<UserProfile>;
  updateUserActive(userId: string, isActive: boolean): Promise<UserProfile>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseUserService implements UserService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listUsers(): Promise<UserProfile[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("profiles")
      .select("id, email, full_name, role, store_id, permissions, is_active, last_active, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async getUserById(userId: string): Promise<UserProfile | null> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("profiles")
      .select("id, email, full_name, role, store_id, permissions, is_active, last_active, created_at")
      .eq("id", userId)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  }

  async updateUserRole(
    userId: string,
    role: UserRole,
    permissions?: PermissionsStructure | null,
    storeId?: string | null
  ): Promise<UserProfile> {
    await this.requireAdmin();
    await requireNotSelf(userId);
    await requireCanManageUser(userId);

    const effectivePermissions = getEffectivePermissions(role, permissions || null);

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("profiles")
      .update({
        role,
        permissions: effectivePermissions,
        ...(storeId !== undefined ? { store_id: storeId } : {}),
      })
      .eq("id", userId)
      .select("id, email, full_name, role, store_id, permissions, is_active, last_active, created_at")
      .single();

    if (error) throw error;
    return data as UserProfile;
  }

  async updateUserActive(userId: string, isActive: boolean): Promise<UserProfile> {
    await this.requireAdmin();
    await requireNotSelf(userId);
    await requireCanManageUser(userId);

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("profiles")
      .update({ is_active: isActive })
      .eq("id", userId)
      .select("id, email, full_name, role, store_id, permissions, is_active, last_active, created_at")
      .single();

    if (error) throw error;
    return data as UserProfile;
  }
}

export const userService: UserService = new SupabaseUserService();
