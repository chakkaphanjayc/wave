# Database Migrations

SQL migrations สำหรับ Supabase (Postgres)

## วิธีติดตั้ง Supabase

### 1. สร้างโปรเจกต์ Supabase

1. ไปที่ [supabase.com](https://supabase.com) และสร้างบัญชี/ล็อกอิน
2. กด **New Project** → ตั้งชื่อโปรเจกต์ (เช่น `shopapp`)
3. ตั้งรหัส Database Password (เก็บไว้ให้ดี)
4. เลือก Region ใกล้ที่สุด (เช่น Singapore)
5. รอประมาณ 1-2 นาทีจนโปรเจกต์พร้อม

### 2. คัดลอก API Keys

> **⚠️ สำคัญ:** Supabase กำลังเปลี่ยนระบบ API Keys ใหม่! แนะนำให้ใช้ **Publishable Key** แทน `anon` key และ **Secret Key** แทน `service_role` key
>
> **Publishable Key** (`sb_publishable_...`):
>
> - ✅ ปลอดภัยกว่า: สามารถ rotate ได้โดยไม่กระทบแอป
> - ✅ ใช้กับ client-side (web, mobile, desktop, CLI)
> - ✅ ไม่มีอายุหมดเขต 10 ปีเหมือน JWT
>
> **Legacy `anon` key** (JWT):
>
> - ⚠️ ยังใช้ได้แต่ไม่แนะนำสำหรับโปรเจกต์ใหม่
> - ⚠️ ถ้า rotate JWT secret ต้องอัปเดททุกแอป
> - ⚠️ มีอายุ 10 ปี (ถ้ารั่วไหลใช้ได้นาน)

**วิธีหา API Keys:**

1. ไปที่ **Project Settings** → **API**
2. สำหรับโปรเจกต์ใหม่ (แนะนำ):

   - เปิดแท็บ **API Keys**
   - ถ้ายังไม่มี Publishable Key ให้กด **Create new API Keys**
   - คัดลอก:
     - `Project URL` → ใส่ใน `NEXT_PUBLIC_SUPABASE_URL`
     - `Publishable key` (`sb_publishable_...`) → ใส่ใน `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `Secret key` (`sb_secret_...`) → ใส่ใน `SUPABASE_SERVICE_ROLE_KEY` (ใช้ server-side only!)

3. สำหรับโปรเจกต์เก่า (legacy):
   - เปิดแท็บ **Legacy API Keys**
   - คัดลอก:
     - `Project URL` → ใส่ใน `NEXT_PUBLIC_SUPABASE_URL`
     - `anon public` key → ใส่ใน `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `service_role` key → ใส่ใน `SUPABASE_SERVICE_ROLE_KEY` (ใช้ server-side only!)

> **🔐 Security Best Practices:**
>
> - ✅ Publishable/anon key ใช้ใน client-side ได้ (public)
> - ❌ **ห้าม** เปิดเผย Secret/service_role key! (server-side only)
> - ✅ ใช้ Row Level Security (RLS) เพื่อป้องกันข้อมูล
> - ✅ ตรวจสอบ [Security Advisor](https://supabase.com/dashboard/project/_/advisors/security) สม่ำเสมอ

### 3. สร้างไฟล์ .env.local

```bash
cd /path/to/shopapp
cp .env.example .env.local
```

แก้ไขไฟล์ `.env.local`:

```env
# Project URL
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co

# Publishable Key (แนะนำ) หรือ anon key (legacy)
# ใช้ใน client-side (web pages, mobile apps)
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxx...
# หรือ (legacy): eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Secret Key (แนะนำ) หรือ service_role (legacy)
# ⚠️ ห้ามเปิดเผย! ใช้ server-side only (Edge Functions, API Routes)
# SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxx...

# Store ID
NEXT_PUBLIC_STORE_ID=00000000-0000-0000-0000-000000000001
```

> **⚠️ คำเตือน Security:**
>
> - ✅ `NEXT_PUBLIC_*` = ปลอดภัย (public, ใช้ใน browser ได้)
> - ❌ `SUPABASE_SERVICE_ROLE_KEY` = **อันตราย!** ห้ามใส่ `NEXT_PUBLIC_`
> - Secret/service_role key มี full access ข้ามทุก RLS policies
> - ถ้ารั่วไหล: [Rotate ทันที](https://supabase.com/dashboard/project/_/settings/api-keys)

### 4. รัน SQL Migration

**วิธี A: ผ่าน Supabase Dashboard**

1. ไปที่ **SQL Editor** ใน Supabase Dashboard
2. คัดลอก SQL จากไฟล์ `migrations/0001_init.sql`
3. วางและกด **Run** (อาจต้องรันทีละส่วนถ้ามีปัญหา)

**วิธี B: ผ่าน Supabase CLI**

```bash
# ติดตั้ง Supabase CLI
npm install -g supabase

# ล็อกอิน
supabase login

# เชื่อมโปรเจกต์
supabase link --project-ref YOUR_PROJECT_REF

# รัน migration
supabase db push
```

### 5. เปิด Realtime

ขั้นตอนละเอียดเพื่อเปิดใช้งาน Supabase Realtime สำหรับตารางคำสั่งซื้อ:

1. เปิดผ่าน Dashboard (แนะนำ)

- ไปที่หน้าโปรเจกต์ Supabase → เมนู **Database** → **Replication** → **Realtime**
- ตรวจสอบว่า Realtime เปิดอยู่สำหรับโปรเจกต์
- ไปที่เมนู **Tables** → เลือกตาราง `orders` และ `order_events`
- เปิดสวิตช์ "Realtime" (อาจอยู่ในคอลัมน์ Realtime หรือในหน้า Settings ของแต่ละตาราง)

2. เปิดผ่าน SQL (ทางเลือก หากต้องการสคริปต์อัตโนมัติ)

```sql
-- เพิ่มตารางลงใน publication ที่ Supabase ใช้สำหรับ Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_events;
```

3. ตรวจสอบการรับเหตุการณ์ (Verification)

ตัวอย่าง client (Next.js) สำหรับติดตามการเปลี่ยนแปลงใน `orders`:

```ts
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// ฟังทุกเหตุการณ์: INSERT/UPDATE/DELETE
supabase
  .channel("orders-updates")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "orders" },
    (payload) => {
      console.log("orders change", payload);
    }
  )
  .subscribe();
```

4. เงื่อนไขสำคัญ (Gotchas)

- Realtime เคารพ RLS: ผู้ใช้ต้องมีสิทธิ์เห็นแถวตามนโยบาย RLS มิฉะนั้นจะไม่ได้รับ event
- ใช้ `Publishable/anon key` ฝั่ง client (ห้ามใช้ secret/service_role ใน browser)
- การเชื่อมต่อแบบ public มีเวลาสูงสุด ~24 ชั่วโมง → แนะนำ authenticate ผู้ใช้ด้วย Supabase Auth ในแอปที่เปิดทิ้งนาน
- ถ้าไม่เห็น event: ตรวจสอบว่าตารางถูกเพิ่มเข้า `supabase_realtime` publication แล้ว และสวิตช์ Realtime ใน Dashboard ถูกเปิด

### 6. สร้าง Storage Bucket (สำหรับรูปสินค้า)

1. ไปที่ **Storage** → **New Bucket**
2. ตั้งชื่อ `product-images`
3. ตั้งค่า:
   - Public bucket: **ON** (สำหรับอ่านรูปได้โดยไม่ต้อง auth)
4. เพิ่ม Policy:
   - **SELECT**: Allow public access
   - **INSERT/UPDATE/DELETE**: Allow authenticated users with role staff/admin

### 7. สร้าง User Admin คนแรก

1. ไปที่ **Authentication** → **Users** → **Add User**
2. ใส่ email/password
3. หลังสร้างแล้ว ไปที่ **SQL Editor** รัน:

```sql
-- แทน YOUR_USER_ID ด้วย UUID ของ user ที่เพิ่งสร้าง
INSERT INTO profiles (id, email, full_name, role, store_id)
VALUES (
  'YOUR_USER_ID',
  'admin@example.com',
  'Admin',
  'admin',
  '00000000-0000-0000-0000-000000000001'
);
```

## โครงสร้างตาราง

| ตาราง                   | คำอธิบาย                         |
| ----------------------- | -------------------------------- |
| `stores`                | ข้อมูลร้านค้า/สาขา               |
| `profiles`              | ผู้ใช้งาน (เชื่อมกับ auth.users) |
| `categories`            | หมวดหมู่สินค้า                   |
| `products`              | สินค้า                           |
| `product_options`       | กลุ่มตัวเลือก (Size, Ice)        |
| `product_option_values` | ค่าตัวเลือก (S/M/L)              |
| `orders`                | ออเดอร์                          |
| `order_items`           | รายการในออเดอร์                  |
| `order_events`          | ประวัติสถานะออเดอร์              |
| `order_sequences`       | ลำดับเลขออเดอร์รายวัน            |
| `audit_logs`            | ประวัติการเปลี่ยนแปลง            |

## Row Level Security (RLS)

- **Categories/Products**: อ่านได้ทุกคน, แก้ไขได้เฉพาะ staff/admin
- **Orders**: สร้างได้ทุกคน (kiosk/qr), อ่าน/แก้ได้เฉพาะ staff/admin
- **Audit Logs**: อ่านได้เฉพาะ admin

## Realtime Channels

- `orders` - รับการเปลี่ยนแปลงออเดอร์แบบ realtime
- `order_events` - รับประวัติสถานะออเดอร์

## ทดสอบการเชื่อมต่อ

```bash
cd /path/to/shopapp
npx -y yarn@latest dev
```

เปิด http://localhost:3000/kiosk และลองสั่งออเดอร์

---

## 🔑 API Keys และ Security

### ประเภท API Keys

Supabase มี API Keys 2 แบบ:

| Key Type                    | รูปแบบ               | ระดับสิทธิ์    | ใช้ที่ไหน                                                     |
| --------------------------- | -------------------- | -------------- | ------------------------------------------------------------- |
| **Publishable Key** (แนะนำ) | `sb_publishable_...` | ต่ำ (ผ่าน RLS) | ✅ Client-side: web, mobile, desktop, CLI, GitHub Actions     |
| **Secret Key** (แนะนำ)      | `sb_secret_...`      | สูง (ข้าม RLS) | ❌ Server-side only: Edge Functions, API Routes, admin panels |
| **anon** (legacy)           | JWT (long)           | ต่ำ (ผ่าน RLS) | ✅ Client-side (เหมือน publishable)                           |
| **service_role** (legacy)   | JWT (long)           | สูง (ข้าม RLS) | ❌ Server-side only (เหมือน secret)                           |

### ทำไมต้องใช้ Publishable/Secret Keys แทน anon/service_role?

**ข้อดี Publishable/Secret Keys:**

- ✅ **Rotate ง่าย:** สร้าง key ใหม่ได้ทันที ไม่กระทบแอปอื่น
- ✅ **ไม่มี downtime:** ใช้ key เก่า+ใหม่พร้อมกันระหว่าง transition
- ✅ **ปลอดภัยกว่า:** ไม่ผูกกับ JWT secret (ถ้า JWT secret รั่วไหลไม่กระทบ)
- ✅ **สั้นกว่า:** ไม่ใช่ JWT ยาว ๆ เหมือน legacy keys
- ✅ **Mobile-friendly:** อัปเดต key ได้โดยไม่ต้องรอ App Store/Play Store review

**ปัญหา anon/service_role (legacy):**

- ⚠️ **ผูกกับ JWT secret:** Rotate JWT secret = ต้องเปลี่ยนทุก key
- ⚠️ **Downtime:** ถ้า rotate mobile apps ต้องรอ app review (อาจเป็นสัปดาห์)
- ⚠️ **ไม่สามารถ rollback:** Rotate JWT secret แล้วย้อนกลับไม่ได้
- ⚠️ **อายุ 10 ปี:** ถ้ารั่วไหล attacker ใช้ได้นาน
- ⚠️ **ขนาดใหญ่:** JWT ยาวมาก ยากต่อการจัดการและ log

### Security Best Practices

#### สำหรับ Publishable/anon Keys (Client-side)

✅ **ทำได้:**

- ใส่ใน web pages (bundle ใน JavaScript)
- ใส่ใน mobile/desktop apps
- ใส่ใน CLI tools
- Commit ใน Git (public)
- ส่งผ่าน network (HTTPS)

⚠️ **ข้อจำกัด:**

- ไม่ป้องกัน reverse engineering
- ไม่ป้องกัน network inspection
- ไม่ป้องกัน XSS/CSRF attacks

🔐 **วิธีป้องกันข้อมูล:**

- **ต้องเปิด Row Level Security (RLS) บนทุกตาราง**
- ตรวจสอบ RLS policies สม่ำเสมอ
- ใช้ Supabase Auth + RLS เพื่อแยกข้อมูลแต่ละ user
- ตรวจสอบ [Security Advisor](https://supabase.com/dashboard/project/_/advisors/security)

#### สำหรับ Secret/service_role Keys (Server-side)

❌ **ห้าม:**

- ❌ ใส่ใน web pages/client-side code
- ❌ ใส่ใน mobile/desktop apps
- ❌ ส่งผ่าน URL/query params
- ❌ ใส่ชื่อขึ้นต้นด้วย `NEXT_PUBLIC_`
- ❌ Commit ใน Git (public)
- ❌ ส่งผ่าน chat/email/SMS
- ❌ ใช้ใน browser (แม้ localhost)
- ❌ ใช้ใน public computers
- ❌ Log ค่าเต็ม (log แค่ 3-6 ตัวแรก)

✅ **ทำได้:**

- ใช้ใน Edge Functions
- ใช้ใน API Routes (server-side only)
- ใช้ใน admin panels (with auth)
- ใช้ใน background jobs
- เก็บใน environment variables (encrypted)
- ใช้ password managers สำหรับแชร์

🔐 **วิธีจัดการ:**

```bash
# ✅ ถูก: Server-side only
SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxx

# ❌ ผิด: ชื่อขึ้นต้นด้วย NEXT_PUBLIC_ จะรั่วไป client
NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxx
```

### ถ้า Secret Key รั่วไหลต้องทำอย่างไร?

**สำหรับ Secret Keys (sb*secret*...):**

1. ไปที่ [API Keys Dashboard](https://supabase.com/dashboard/project/_/settings/api-keys)
2. สร้าง secret key ใหม่ → copy ไปแทนที่
3. รอจน components ทั้งหมดใช้ key ใหม่
4. ลบ key เก่าที่รั่วไหล (ไม่สามารถกู้คืน!)

**สำหรับ service_role (legacy):**

- **Option 1 (แนะนำ):** เปลี่ยนไปใช้ secret key แทน (ไม่มี downtime)
- **Option 2 (ไม่แนะนำ):** [Rotate JWT secret](https://supabase.com/dashboard/project/_/settings/jwt) (mobile apps จะ downtime)

### Edge Functions และ --no-verify-jwt

⚠️ **สำคัญ:** Edge Functions ยังไม่รองรับ publishable/secret keys สำหรับ JWT verification

```bash
# ต้องใช้ --no-verify-jwt flag
supabase functions serve --no-verify-jwt

# และทำ API key verification เองใน Edge Function code
```

### Realtime Connections

- Publishable/secret keys: จำกัด 24 ชั่วโมง
- ต้อง upgrade connection ด้วย user authentication (Supabase Auth)

### Migration จาก anon/service_role ไป publishable/secret

1. **สร้าง publishable/secret keys:**

   - ไปที่ [API Keys](https://supabase.com/dashboard/project/_/settings/api-keys)
   - กด **Create new API Keys**
   - Copy keys ใหม่

2. **Zero-downtime migration:**

   - เก็บ keys เก่าไว้ (ยังใช้งานได้)
   - ค่อย ๆ เปลี่ยน clients ทีละตัว
   - ตรวจสอบ "Last used" indicators
   - ยืนยันว่าไม่มี client ใช้ keys เก่าแล้ว

3. **Deactivate legacy keys:**
   - ไปที่ [API Keys](https://supabase.com/dashboard/project/_/settings/api-keys)
   - Deactivate anon/service_role keys
   - สามารถ re-activate ได้ถ้าจำเป็น

### สรุป

| สถานการณ์                       | ใช้ Key ไหน?                                      |
| ------------------------------- | ------------------------------------------------- |
| Web page (client-side)          | ✅ Publishable หรือ anon                          |
| Mobile app                      | ✅ Publishable หรือ anon                          |
| Next.js API Route (server-side) | ❌ Secret หรือ service_role                       |
| Edge Function                   | ❌ Secret หรือ service_role (+ `--no-verify-jwt`) |
| Admin panel                     | ❌ Secret หรือ service_role                       |
| Background job                  | ❌ Secret หรือ service_role                       |

**อ่านเพิ่มเติม:**

- [Supabase API Keys Documentation](https://supabase.com/docs/guides/api/api-keys)
- [Security Advisor](https://supabase.com/dashboard/project/_/advisors/security)
- [API Keys Dashboard](https://supabase.com/dashboard/project/_/settings/api-keys)
