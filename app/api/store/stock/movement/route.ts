///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeStockService } from "@/lib/services/storeStockService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function POST(request: Request) {
  try {
    const payload = await request.json();

    await storeStockService.updateStock({
      storeId: payload.storeId,
      productStockId: payload.productStockId,
      quantityChange: payload.quantityChange,
      movementType: payload.movementType,
      notes: payload.notes ?? null,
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
