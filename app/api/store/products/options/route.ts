///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeProductOptionsService } from "@/lib/services/storeProductOptionsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const storeId = url.searchParams.get("storeId");
    const masterProductId = url.searchParams.get("masterProductId");

    if (!storeId || !masterProductId) {
      return NextResponse.json({ error: "storeId and masterProductId are required" }, { status: 400 });
    }

    const snapshot = await storeProductOptionsService.getSnapshot({ storeId, masterProductId });
    return NextResponse.json(snapshot);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    await storeProductOptionsService.createOption({
      storeId: payload.storeId,
      storeProductId: payload.storeProductId,
      name: payload.name,
      name_th: payload.name_th ?? null,
      is_required: payload.is_required ?? false,
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
