///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { catalogService } from "@/lib/services/catalogService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const search = url.searchParams.get("search");
    const isActiveParam = url.searchParams.get("isActive");
    const limitParam = url.searchParams.get("limit");
    const offsetParam = url.searchParams.get("offset");

    const isActive = isActiveParam === null ? null : isActiveParam === "true";
    const limit = limitParam ? Number(limitParam) : null;
    const offset = offsetParam ? Number(offsetParam) : null;

    const products = await catalogService.listProducts({
      search,
      isActive,
      limit,
      offset,
    });
    return NextResponse.json({ products });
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
