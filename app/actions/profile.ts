///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------

"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

interface UpdateProfileResponse {
  success: boolean;
  message: string;
  error?: string;
}

/**
 * Updates user's full name in the profiles table
 */
export async function updateFullName(
  fullName: string
): Promise<UpdateProfileResponse> {
  try {
    if (!fullName || fullName.trim().length === 0) {
      return {
        success: false,
        message: "Name cannot be empty",
        error: "VALIDATION_ERROR",
      };
    }

    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        success: false,
        message: "User not authenticated",
        error: "AUTH_ERROR",
      };
    }

    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim() })
      .eq("id", user.id);

    if (error) {
      return {
        success: false,
        message: "Failed to update name",
        error: error.message,
      };
    }

    revalidatePath("/profile");
    return {
      success: true,
      message: "Name updated successfully",
    };
  } catch (err) {
    return {
      success: false,
      message: "An error occurred while updating name",
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

/**
 * Updates user's password in Supabase Auth
 */
export async function updatePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<UpdateProfileResponse> {
  try {
    // Validation
    if (!currentPassword || !newPassword || !confirmPassword) {
      return {
        success: false,
        message: "All password fields are required",
        error: "VALIDATION_ERROR",
      };
    }

    if (newPassword.length < 8) {
      return {
        success: false,
        message: "New password must be at least 8 characters long",
        error: "VALIDATION_ERROR",
      };
    }

    if (newPassword !== confirmPassword) {
      return {
        success: false,
        message: "Passwords do not match",
        error: "VALIDATION_ERROR",
      };
    }

    if (newPassword === currentPassword) {
      return {
        success: false,
        message: "New password must be different from current password",
        error: "VALIDATION_ERROR",
      };
    }

    const supabase = await supabaseServer();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return {
        success: false,
        message: "User not authenticated",
        error: "AUTH_ERROR",
      };
    }

    // Verify current password by attempting to sign in
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (signInError) {
      return {
        success: false,
        message: "Current password is incorrect",
        error: "INVALID_PASSWORD",
      };
    }

    // Update password
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return {
        success: false,
        message: "Failed to update password",
        error: updateError.message,
      };
    }

    revalidatePath("/profile");
    return {
      success: true,
      message: "Password updated successfully",
    };
  } catch (err) {
    return {
      success: false,
      message: "An error occurred while updating password",
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

/**
 * Fetches user profile information
 */
export async function fetchUserProfile() {
  try {
    const supabase = await supabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return null;
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .eq("id", user.id)
      .single();

    if (error) {
      console.error("Error fetching profile:", error);
      return null;
    }

    return {
      ...profile,
      auth_email: user.email,
      last_sign_in: user.last_sign_in_at,
    };
  } catch (err) {
    console.error("Error in fetchUserProfile:", err);
    return null;
  }
}
