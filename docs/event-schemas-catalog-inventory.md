# Event Schemas: Catalog & Inventory

วันที่: 2026-01-16

## Event Envelope

ทุก event ใช้โครงสร้างกลางเดียวกัน:

```json
{
  "id": "uuid",
  "type": "ProductUpdated",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "catalog",
  "payload": {}
}
```

## Catalog Events

### ProductCreated (v1)

```json
{
  "id": "uuid",
  "type": "ProductCreated",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "catalog",
  "payload": {
    "productId": "uuid",
    "name": "Latte",
    "nameTh": "ลาเต้",
    "sku": "LATTE-001",
    "isActive": true,
    "sortOrder": 10
  }
}
```

### ProductUpdated (v1)

```json
{
  "id": "uuid",
  "type": "ProductUpdated",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "catalog",
  "payload": {
    "productId": "uuid",
    "changes": {
      "name": "Latte",
      "nameTh": "ลาเต้",
      "sku": "LATTE-001",
      "isActive": true,
      "sortOrder": 10
    }
  }
}
```

### ProductDeactivated (v1)

```json
{
  "id": "uuid",
  "type": "ProductDeactivated",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "catalog",
  "payload": {
    "productId": "uuid",
    "isActive": false
  }
}
```

## Inventory Events

### StockAdjusted (v1)

```json
{
  "id": "uuid",
  "type": "StockAdjusted",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "inventory",
  "payload": {
    "stockId": "uuid",
    "warehouseId": "uuid",
    "productId": "uuid",
    "quantityBefore": 100,
    "quantityAfter": 80,
    "reason": "sales"
  }
}
```

### StockReorderPointHit (v1)

```json
{
  "id": "uuid",
  "type": "StockReorderPointHit",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "inventory",
  "payload": {
    "stockId": "uuid",
    "warehouseId": "uuid",
    "productId": "uuid",
    "quantity": 20,
    "reorderPoint": 25
  }
}
```

### LocationCreated (v1)

```json
{
  "id": "uuid",
  "type": "LocationCreated",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "inventory",
  "payload": {
    "locationId": "uuid",
    "warehouseId": "uuid",
    "code": "A-01",
    "name": "Shelf A1",
    "nameTh": "ชั้น A1"
  }
}
```
