///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeProductDetailService } from "@/lib/services/storeProductDetailService";

export async function GET(
  request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const params = await context.params;
    const url = new URL(request.url);
    const storeId = url.searchParams.get("storeId");

    const detail = await storeProductDetailService.getProductDetail({
      productId: params.productId,
      storeId,
    });

    if (!detail) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(detail);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
