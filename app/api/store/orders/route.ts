///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeOrdersService } from "@/lib/services/storeOrdersService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const storeId = url.searchParams.get("storeId");
    const statusParam = url.searchParams.get("status");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const limitParam = url.searchParams.get("limit");
    const offsetParam = url.searchParams.get("offset");

    if (!storeId) {
      return NextResponse.json({ error: "storeId is required" }, { status: 400 });
    }

    const statuses = statusParam ? statusParam.split(",").map(s => s.trim()).filter(Boolean) : null;
    const limit = limitParam ? Number(limitParam) : null;
    const offset = offsetParam ? Number(offsetParam) : null;

    const orders = await storeOrdersService.listStoreOrders({
      storeId,
      statuses,
      from,
      to,
      limit,
      offset,
    });

    return NextResponse.json({ orders });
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
