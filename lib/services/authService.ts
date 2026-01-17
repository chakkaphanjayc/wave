///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getCurrentUser, requireAuth, type UserSession } from "@/lib/auth/check-access";

export interface AuthService {
  getCurrentUser(): Promise<UserSession | null>;
  requireAuth(): Promise<UserSession>;
}

export class SupabaseAuthService implements AuthService {
  async getCurrentUser(): Promise<UserSession | null> {
    return getCurrentUser();
  }

  async requireAuth(): Promise<UserSession> {
    return requireAuth();
  }
}

export const authService: AuthService = new SupabaseAuthService();
