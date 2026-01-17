///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { supabaseServer } from "@/lib/supabase/server";

export interface CurrentProfileInfo {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  created_at: string | null;
  last_sign_in_at: string | null;
}

export interface ProfileService {
  getCurrentProfile(): Promise<CurrentProfileInfo | null>;
}

export class SupabaseProfileService implements ProfileService {
  async getCurrentProfile(): Promise<CurrentProfileInfo | null> {
    const supabase = await supabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return null;

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .eq("id", user.id)
      .single();

    if (error || !profile) return null;

    return {
      id: profile.id,
      email: profile.email || user.email || "",
      full_name: profile.full_name,
      role: profile.role,
      created_at: profile.created_at,
      last_sign_in_at: user.last_sign_in_at || null,
    };
  }
}

export const profileService: ProfileService = new SupabaseProfileService();
