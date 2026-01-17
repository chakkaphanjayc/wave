///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

export type ServiceName =
  | "auth"
  | "users"
  | "stores"
  | "catalog"
  | "inventory"
  | "orders"
  | "payments"
  | "notifications"
  | "reports"
  | "audit";

export interface ServiceContract {
  name: ServiceName;
  version: string;
  description?: string;
  baseUrl?: string;
  events?: string[];
  apis?: string[];
}

export interface EventEnvelope<TPayload> {
  id: string;
  type: string;
  version: string;
  emittedAt: string;
  correlationId: string;
  source: ServiceName;
  payload: TPayload;
}

export const SERVICE_CATALOG: ServiceContract[] = [
  { name: "auth", version: "v1", apis: ["/auth/login", "/auth/logout", "/auth/me"] },
  { name: "users", version: "v1", apis: ["/users", "/users/{id}", "/users/{id}/role"] },
  {
    name: "catalog",
    version: "v1",
    apis: ["/catalog/products"],
    events: ["ProductCreated", "ProductUpdated", "ProductDeactivated"],
  },
  {
    name: "inventory",
    version: "v1",
    apis: ["/inventory/stocks", "/inventory/locations"],
    events: ["StockAdjusted", "StockReorderPointHit", "LocationCreated"],
  },
  {
    name: "orders",
    version: "v1",
    apis: ["/orders", "/orders/{id}", "/orders/checkout"],
    events: ["OrderPlaced", "OrderStatusChanged", "OrderCancelled"],
  },
  {
    name: "stores",
    version: "v1",
    apis: ["/stores/{id}", "/store/orders", "/store/orders/{id}", "/store/orders/items"],
  },
  {
    name: "payments",
    version: "v1",
    apis: ["/payments", "/payments/{id}", "/payments/record"],
    events: ["PaymentRecorded", "PaymentAllocated", "PaymentVoided"],
  },
  { name: "notifications", version: "v1", events: ["NotificationRequested"] },
  { name: "reports", version: "v1", apis: ["/reports"] },
  { name: "audit", version: "v1", events: ["AuditLogged"] },
];
