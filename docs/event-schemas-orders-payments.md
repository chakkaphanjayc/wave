# Event Schemas: Orders & Payments

วันที่: 2026-01-16

## Event Envelope

ทุก event ใช้โครงสร้างกลางเดียวกัน:

```json
{
  "id": "uuid",
  "type": "OrderPlaced",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "orders",
  "payload": {}
}
```

## Orders Events

### OrderPlaced (v1)

```json
{
  "id": "uuid",
  "type": "OrderPlaced",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "orders",
  "payload": {
    "orderId": "uuid",
    "orderNumber": "ORD-2026-0001",
    "storeId": "uuid",
    "totalAmount": 250.0,
    "status": "pending",
    "channel": "kiosk"
  }
}
```

### OrderStatusChanged (v1)

```json
{
  "id": "uuid",
  "type": "OrderStatusChanged",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "orders",
  "payload": {
    "orderId": "uuid",
    "orderNumber": "ORD-2026-0001",
    "fromStatus": "pending",
    "toStatus": "confirmed"
  }
}
```

### OrderCancelled (v1)

```json
{
  "id": "uuid",
  "type": "OrderCancelled",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "orders",
  "payload": {
    "orderId": "uuid",
    "orderNumber": "ORD-2026-0001",
    "reason": "customer_request"
  }
}
```

## Payments Events

### PaymentRecorded (v1)

```json
{
  "id": "uuid",
  "type": "PaymentRecorded",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "payments",
  "payload": {
    "paymentId": "uuid",
    "paymentNo": "PAY-2026-0001",
    "amount": 250.0,
    "method": "CASH",
    "reference": "receipt-001"
  }
}
```

### PaymentAllocated (v1)

```json
{
  "id": "uuid",
  "type": "PaymentAllocated",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "payments",
  "payload": {
    "paymentId": "uuid",
    "invoiceId": "uuid",
    "amount": 250.0
  }
}
```

### PaymentVoided (v1)

```json
{
  "id": "uuid",
  "type": "PaymentVoided",
  "version": "v1",
  "emittedAt": "2026-01-16T12:00:00.000Z",
  "correlationId": "uuid",
  "source": "payments",
  "payload": {
    "paymentId": "uuid",
    "paymentNo": "PAY-2026-0001",
    "reason": "voided_by_admin"
  }
}
```
