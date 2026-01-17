ShopApp: Kiosk + Staff + Admin PWA using Next.js + Supabase.

## Getting Started

Prerequisites:

- Create a Supabase project and copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` into `.env.local` (see `.env.example`).
- Ensure Node.js 18+ is installed. This project uses Yarn (via `npx yarn`).

Run the development server:

```bash
npx -y yarn@latest dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

Key routes:

- `app/kiosk` – หน้าคีออสสั่งออเดอร์
- `app/staff` – Dashboard แบบ realtime
- `app/admin` – CRUD สินค้า/หมวด/ตัวเลือก/ราคา/รูปภาพ

Libraries:

- Supabase JS SDK (`lib/supabase/*`)
- Sonner (toast) on `app/layout.tsx`

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new). Configure environment variables in Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
