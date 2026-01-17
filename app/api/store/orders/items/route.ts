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
    const orderIdsParam = url.searchParams.get("orderIds");

    if (!storeId || !orderIdsParam) {
      return NextResponse.json({ error: "storeId and orderIds are required" }, { status: 400 });
    }

    const orderIds = orderIdsParam.split(",").map(id => id.trim()).filter(Boolean);
    if (orderIds.length === 0) {
      return NextResponse.json({ error: "orderIds is empty" }, { status: 400 });
    }

    const items = await storeOrdersService.listOrderItems({ storeId, orderIds });
    return NextResponse.json({ items });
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
