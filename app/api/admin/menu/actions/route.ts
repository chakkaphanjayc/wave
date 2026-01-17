///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminMenuService } from "@/lib/services/adminMenuService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const action = payload?.action as string | undefined;

    if (!action) {
      return NextResponse.json({ error: "action is required" }, { status: 400 });
    }

    switch (action) {
      case "product.create": {
        const productId = await adminMenuService.createProduct(payload.data);
        return NextResponse.json({ productId }, { status: 201 });
      }
      case "product.update": {
        await adminMenuService.updateProduct(payload.id, payload.data);
        return NextResponse.json({ ok: true });
      }
      case "product.delete": {
        await adminMenuService.deleteProduct(payload.id);
        return NextResponse.json({ ok: true });
      }
      case "product.toggle": {
        await adminMenuService.toggleProductActive(payload.id, payload.is_active);
        return NextResponse.json({ ok: true });
      }
      case "category.create": {
        await adminMenuService.createCategory(payload.data);
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "category.update": {
        await adminMenuService.updateCategory(payload.id, payload.data);
        return NextResponse.json({ ok: true });
      }
      case "category.delete": {
        await adminMenuService.deleteCategory(payload.id);
        return NextResponse.json({ ok: true });
      }
      case "ingredient.add": {
        await adminMenuService.addIngredient(payload.data);
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "ingredient.delete": {
        await adminMenuService.deleteIngredient(payload.id);
        return NextResponse.json({ ok: true });
      }
      case "masterIngredient.create": {
        await adminMenuService.createMasterIngredient(payload.data);
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "masterIngredient.update": {
        await adminMenuService.updateMasterIngredient(payload.id, payload.data);
        return NextResponse.json({ ok: true });
      }
      case "products.push": {
        const result = await adminMenuService.pushProductsToStores({ storeIds: payload.storeIds || [] });
        return NextResponse.json(result);
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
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
