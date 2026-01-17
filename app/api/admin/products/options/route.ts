import { getAdminClient } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { productId, options } = body;

    if (!productId || !options) {
      return NextResponse.json(
        { error: "Missing productId or options" },
        { status: 400 }
      );
    }

    // Verify user is authenticated
    const serverSupabase = await supabaseServer();
    
    // Use getUser() instead of getSession() for server-side auth validation
    const { data: { user }, error: authError } = await serverSupabase.auth.getUser();

    if (authError || !user) {
      console.error("Auth error:", authError);
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    console.log("Authenticated user:", { userId: user.id, email: user.email });

    // Check if user is superadmin
    const { data: profile, error: profileError } = await serverSupabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    console.log("Profile lookup:", { userId: user.id, profile, profileError });

    if (profileError) {
      console.error("Profile lookup error:", profileError);
      return NextResponse.json(
        { error: "Could not verify user role" },
        { status: 500 }
      );
    }

    if (!profile || profile.role !== "super_admin") {
      console.warn("Access denied:", { userRole: profile?.role, userId: user.id });
      return NextResponse.json(
        { error: "Forbidden: Only super_admin can modify products" },
        { status: 403 }
      );
    }

    // Use admin client to save options
    const adminSupabase = getAdminClient();

    // Delete existing options
    await adminSupabase
      .from("master_product_options")
      .delete()
      .eq("master_product_id", productId);

    // Insert new options
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const { data: optData, error: optError } = await adminSupabase
        .from("master_product_options")
        .insert({
          master_product_id: productId,
          name: opt.name,
          name_th: opt.name_th || null,
          is_required: opt.is_required,
          sort_order: i,
        })
        .select()
        .single();

      if (optError) throw optError;

      // Save option values
      if (opt.values && opt.values.length > 0) {
        const valueInserts = opt.values.map((v: unknown, idx: number) => {
          if (typeof v !== 'object' || v === null || !('label' in v) || !('price_delta' in v)) {
            throw new Error('Invalid option value structure');
          }
          return {
            option_id: optData.id,
            label: (v as Record<string, unknown>).label,
            label_th: (v as Record<string, unknown>).label_th || null,
            price_delta: (v as Record<string, unknown>).price_delta,
            sort_order: idx,
          };
        });
        const { error: valError } = await adminSupabase
          .from("master_product_option_values")
          .insert(valueInserts);
        if (valError) throw valError;
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving product options:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
