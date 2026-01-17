# แผน Refactor ไปสู่ Microservices + Plugin‑friendly Architecture

วันที่: 2026-01-16

## เป้าหมาย

- แยกโดเมนออกเป็นบริการย่อย (low coupling, high cohesion)
- รองรับ feature toggle เปิด/ปิดฟีเจอร์แบบ runtime
- รองรับ plugin/extension ในอนาคต
- ลดผลกระทบเมื่อเปลี่ยน/เพิ่มฟีเจอร์

## หลักการออกแบบ

- Domain‑Driven Design (bounded contexts)
- Database per service
- Contract‑first (API + Event schema)
- Event‑driven สำหรับการ sync ข้ามบริการ
- Backward compatible migrations

## Domain Decomposition (เบื้องต้น)

1. Auth & Identity
2. Users & Roles
3. Catalog
4. Inventory (Stock/Warehouse/Location)
5. Orders
6. Payments
7. Notifications
8. Reports
9. Audit/Logging

## รูปแบบการสื่อสาร

- Sync: HTTP/REST หรือ gRPC
- Async: Event Bus (Kafka/NATS/SQS)
- ใช้ correlationId ทุก request/event

## API Gateway / BFF

- รวม endpoint สำหรับ Frontend
- auth, rate limit, validation, routing
- ลด coupling ระหว่าง Frontend กับ service จริง

## Feature Toggle & Plugin Framework

- Feature flags ที่กำหนดได้ทั้ง global + per‑tenant
- Plugin contract: discovery + registration + lifecycle hooks
- Extension points: UI slots + backend hooks

## Observability

- Centralized logging
- Tracing (OpenTelemetry)
- Metrics + health checks

## ความเสี่ยงและแนวทางลดความเสี่ยง

- การย้าย data: ใช้ dual‑write + event sync ชั่วคราว
- การเปลี่ยน contract: ใช้ versioning และ contract tests
- ความซับซ้อนของระบบ: แยกเฟส และทำ monitoring เต็มรูปแบบ

## Roadmap (Phases)

### Phase 0: Foundation (เริ่มทันที)

- วางโครงสร้าง contracts, feature flags, plugin registry ใน codebase
- เพิ่มมาตรฐาน event envelope + service contract แบบกลาง
- ตั้งค่า service catalog (ชื่อ service และ capabilities)

### Phase 1: Auth + Users/Role

- แยก auth และ user management ออกเป็น service
- ใช้ JWT + service‑to‑service auth
- ทำ user cache ใน BFF

### Phase 2: Catalog + Inventory

- แยก catalog และ inventory service
- sync ผ่าน event (ProductUpdated, StockAdjusted)

### Phase 3: Orders + Payments

- แยก order orchestration + payment service
- ใช้ saga/compensation flow

### Phase 4: Notifications + Reports

- event‑driven notification
- reporting service แยก read model

### Phase 5: Plugin Framework

- plugin discovery + permission model
- UI slot registry + backend hooks

## Output ที่ต้องมีในแต่ละ Phase

- API contract (OpenAPI / protobuf)
- Event schema (JSON Schema)
- Integration tests + contract tests
- Observability dashboard

## ขั้นตอนที่เริ่มทำทันทีใน repo (Phase 0)

- เพิ่มเอกสารแผนและมาตรฐาน contracts
- เพิ่มโมดูล feature flags + plugin registry
- เพิ่ม service catalog และ event envelope

---

## สิ่งที่จะทำต่อจากนี้

1. สร้างโครง contracts + feature flags + plugin registry (ลงมือทำแล้วใน PR นี้)
2. สร้าง service catalog และ event envelope (ลงมือทำแล้วใน PR นี้)
3. เริ่ม Phase 1: Auth/Users
   - เพิ่ม service layer สำหรับ auth/users
   - เพิ่ม BFF endpoints: /api/auth/me และ /api/users
4. เริ่ม Phase 2: Catalog/Inventory
   - เพิ่ม service layer สำหรับ catalog/inventory
   - เพิ่ม BFF endpoints: /api/catalog/products, /api/inventory/stocks, /api/inventory/locations
5. เริ่ม Phase 3: Orders/Payments
   - เพิ่ม service layer สำหรับ orders/payments
   - เพิ่ม BFF endpoints: /api/orders, /api/orders/{id}, /api/payments, /api/payments/{id}
   - เพิ่ม event schema สำหรับ orders/payments
