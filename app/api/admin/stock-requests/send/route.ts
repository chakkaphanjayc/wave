///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminStockRequestsService } from "@/lib/services/adminStockRequestsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    await adminStockRequestsService.markSent({
      requestId: payload.requestId,
      quantity: payload.quantity,
      trackingNumber: payload.trackingNumber ?? null,
      purchaseOrder: payload.purchaseOrder ?? null,
      supplierName: payload.supplierName ?? null,
      storeId: payload.storeId,
      productId: payload.productId ?? null,
      message: payload.message,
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
