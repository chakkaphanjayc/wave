///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminStockService } from "@/lib/services/adminStockService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const stockId = url.searchParams.get("stockId");
    if (!stockId) {
      return NextResponse.json({ error: "stockId is required" }, { status: 400 });
    }

    const movements = await adminStockService.listMovements(stockId);
    return NextResponse.json({ movements });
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
