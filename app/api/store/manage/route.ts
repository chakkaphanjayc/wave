///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeManageService } from "@/lib/services/storeManageService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { supabaseServer } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    let storeId = url.searchParams.get("storeId") || url.searchParams.get("id");

    const supabase = await supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!storeId) {
      const { data: fallbackProfile } = await supabase
        .from("profiles")
        .select("store_id")
        .eq("id", user.id)
        .single();

      storeId = fallbackProfile?.store_id || null;
    }

    if (!storeId) {
      return NextResponse.json({ error: "storeId is required" }, { status: 400 });
    }

    const snapshot = await storeManageService.getSnapshot(storeId);

    const adminClient = getAdminClient();
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("id, email, role, permissions, store_id, full_name")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...snapshot,
      profile,
      user: {
        id: user.id,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("store/manage error", error);
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    if (error instanceof Error && error.message === "Store not found") {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : typeof error === "string"
              ? error
              : "Unknown error",
        ...(process.env.NODE_ENV === "development"
          ? { details: error instanceof Error ? error.stack : JSON.stringify(error) }
          : {}),
      },
      { status: 500 }
    );
  }
}
