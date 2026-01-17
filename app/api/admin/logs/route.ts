///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminLogsService } from "@/lib/services/adminLogsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const logs = await adminLogsService.listLogs({
      action: url.searchParams.get("action"),
      storeId: url.searchParams.get("storeId"),
      userEmail: url.searchParams.get("user"),
      dateFrom: url.searchParams.get("from"),
      dateTo: url.searchParams.get("to"),
      limit: 100,
    });

    const stores = await adminLogsService.listStores();
    return NextResponse.json({ logs, stores });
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
