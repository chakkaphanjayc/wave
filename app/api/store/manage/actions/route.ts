///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeManageService } from "@/lib/services/storeManageService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const { type, storeId } = payload;

    if (!type || !storeId) {
      return NextResponse.json({ error: "type and storeId are required" }, { status: 400 });
    }

    switch (type) {
      case "toggleCategory": {
        await storeManageService.toggleCategory(storeId, payload.categoryId, payload.isActive);
        break;
      }
      case "toggleProductAvailability": {
        await storeManageService.toggleProductAvailability(storeId, payload.productId, payload.isAvailable);
        break;
      }
      case "updateProductPrice": {
        await storeManageService.updateProductPrice(storeId, payload.productId, payload.price ?? null);
        break;
      }
      case "saveInventoryItem": {
        await storeManageService.saveInventoryItem(storeId, payload.itemData, payload.itemId ?? null);
        break;
      }
      case "saveCustomProduct": {
        await storeManageService.saveCustomProduct(storeId, payload.productData, payload.itemId ?? null);
        break;
      }
      case "toggleCustomProduct": {
        await storeManageService.toggleCustomProduct(storeId, payload.itemId, payload.isAvailable);
        break;
      }
      case "savePromotion": {
        await storeManageService.savePromotion(
          storeId,
          payload.promoData,
          payload.promotionId ?? null,
          payload.selectedProducts || []
        );
        break;
      }
      case "deletePromotion": {
        await storeManageService.deletePromotion(storeId, payload.promotionId);
        break;
      }
      case "togglePromotion": {
        await storeManageService.togglePromotion(storeId, payload.promotionId, payload.isActive);
        break;
      }
      case "addRecipeIngredient": {
        await storeManageService.addRecipeIngredient(storeId, payload.recipeData);
        break;
      }
      case "deleteRecipeIngredient": {
        await storeManageService.deleteRecipeIngredient(storeId, payload.recipeId);
        break;
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }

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
