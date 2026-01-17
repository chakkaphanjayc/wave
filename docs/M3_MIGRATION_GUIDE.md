# 🎨 Material Design 3 Migration Guide

## Wave App - Google-Style UI Transformation

**Author**: JayC  
**Date**: January 14, 2026  
**Status**: Implementation Ready

---

## 📊 Executive Summary

This document provides a comprehensive plan to migrate the Wave application from its current custom design system to **Material Design 3 (M3)**, following Google's design principles while maintaining the Ocean Wave brand identity.

### Key Benefits

- ✅ **Improved UX**: Consistent, predictable interactions following Google standards
- ✅ **Better Accessibility**: WCAG AAA compliance with proper focus states and ARIA
- ✅ **Enhanced Performance**: Server Components, code splitting, reduced bundle size
- ✅ **Scalability**: Component-based architecture with design tokens
- ✅ **Brand Consistency**: Ocean Wave colors mapped to M3 color roles

---

## 🎯 Current State Analysis

### Problems Identified

#### **UI/UX Issues**

1. **Inconsistent Spacing**: Mixed padding values (p-3, p-4, p-6, p-8) without system
2. **No Clear Hierarchy**: Cards use arbitrary shadows, buttons lack visual weight
3. **Color System Gaps**: Missing on-surface, state layer colors
4. **Typography Issues**: Font sizes don't follow scale, inconsistent line heights
5. **Accessibility Gaps**: Focus states incomplete, missing ARIA labels

#### **Performance Issues**

1. **Client-Side Heavy**: All pages use "use client" unnecessarily
2. **Large Bundle**: XLSX, icons, Supabase loaded on every page
3. **No Memoization**: Expensive operations cause full re-renders
4. **Sequential Fetching**: Supabase queries create waterfalls

---

## 🎨 Design System Implementation

### **Phase 1: Foundation (Completed ✅)**

#### 1.1 Design Tokens

- ✅ Created `/lib/design-system/tokens.ts` with M3-compliant tokens
- ✅ Color roles: primary, secondary, tertiary, error, success, warning
- ✅ Surface variants: 6 levels (lowest → highest)
- ✅ Typography scale: Display, Headline, Title, Body, Label
- ✅ Elevation: 0-5 levels with proper shadows
- ✅ Shape: 7 radius values (none → full)
- ✅ Motion: Duration + easing curves

#### 1.2 Global Styles

- ✅ Created `/app/globals-m3.css` with M3 variables
- ✅ Typography classes (.text-headline-large, etc.)
- ✅ Color classes (.bg-primary-container, etc.)
- ✅ Elevation classes (.shadow-elevation-1, etc.)
- ✅ Focus states (WCAG AAA compliant)

#### 1.3 Base Components

- ✅ `M3Button` - Filled, Tonal, Outlined, Text, Elevated variants
- ✅ `M3Card` - Filled, Elevated, Outlined variants
- ✅ `M3StatsCard` - Dashboard KPI component
- ✅ Utility function `cn()` for className merging

---

## 🚀 Migration Roadmap

### **Phase 2: Admin Dashboard (Priority 1)**

#### 2.1 Goals

- Convert to Server Component where possible
- Use M3 components (cards, buttons, tables)
- Implement proper data tables
- Add skeleton loading states
- Optimize bundle (dynamic import XLSX)

#### 2.2 File Changes

**`/app/admin/dashboard/page.tsx`** (637 lines)

**Changes Needed:**

```typescript
// BEFORE
"use client";
import * as XLSX from "xlsx"; // ❌ Heavy import

// AFTER
import dynamic from "next/dynamic";
const ExcelExporter = dynamic(() => import("@/components/ExcelExporter"), {
  ssr: false,
  loading: () => <M3Button disabled>Loading...</M3Button>,
});
```

**Component Migration:**

```tsx
// BEFORE: Custom stats card
<div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200">
  <div className="text-3xl font-bold text-slate-900">
    ฿{stats.totalRevenue.toLocaleString()}
  </div>
  <div className="text-sm text-slate-600">Total Revenue</div>
</div>

// AFTER: M3 stats card
<M3StatsCard
  title="Total Revenue"
  value={`฿${stats.totalRevenue.toLocaleString()}`}
  icon={<IconCurrencyDollar size={24} />}
  trend={stats.revenueGrowth}
  iconColor="success"
/>
```

**Button Migration:**

```tsx
// BEFORE
<button className="px-4 py-2 bg-ocean-primary text-white rounded-xl">
  Export to Excel
</button>

// AFTER
<M3Button
  variant="filled"
  icon={<IconFileSpreadsheet />}
  onClick={exportToExcel}
>
  Export to Excel
</M3Button>
```

**Table Migration:**

```tsx
// BEFORE: Custom table
<table className="w-full text-sm">
  <thead className="bg-slate-50">
    <tr>
      <th className="px-4 py-3">Store Name</th>
    </tr>
  </thead>
</table>

// AFTER: M3 Data Table
<M3Card variant="elevated">
  <M3Table>
    <M3TableHead>
      <M3TableRow>
        <M3TableHeader>Store Name</M3TableHeader>
      </M3TableRow>
    </M3TableHead>
    <M3TableBody>
      {/* rows */}
    </M3TableBody>
  </M3Table>
</M3Card>
```

#### 2.3 Performance Optimizations

**Split into Server + Client Components:**

```typescript
// app/admin/dashboard/page.tsx (Server Component)
export default async function AdminDashboardPage() {
  const stats = await getAdminStats(); // Server-side fetch

  return (
    <main className="container-m3 py-6 space-y-6">
      <DashboardHeader />
      <StatsCards stats={stats} />
      <DashboardCharts initialData={stats.chartData} />
    </main>
  );
}

// components/admin/DashboardCharts.tsx (Client Component)
("use client");
export function DashboardCharts({ initialData }) {
  const [period, setPeriod] = useState("week");
  // Only this component is client-side
}
```

**Code Splitting:**

```typescript
// Dynamic import for heavy components
const ExportDialog = dynamic(() => import("./ExportDialog"));
const ChartComponent = dynamic(() => import("./Chart"), {
  loading: () => (
    <M3Card>
      <Skeleton />
    </M3Card>
  ),
});
```

---

### **Phase 3: Shop Management (Priority 2)**

#### 3.1 Goals

- Convert large 2686-line file to modular components
- Implement M3 navigation rail
- Add proper loading/empty states
- Optimize re-renders with memoization

#### 3.2 File Structure Refactor

**BEFORE:**

```
app/shop/manage/page.tsx (2686 lines) ❌
```

**AFTER:**

```
app/shop/manage/
  page.tsx (Server Component ~100 lines) ✅
  components/
    ShopSidebar.tsx (M3 Navigation Rail)
    CategoriesSection.tsx (Client Component)
    ProductsSection.tsx (Client Component)
    OrdersSection.tsx (Client Component)
    InventorySection.tsx (Client Component)
    SummarySection.tsx (Client Component)
```

#### 3.3 Navigation Rail (M3)

```tsx
// components/shop/ShopSidebar.tsx
export function ShopSidebar({ activeTab, onTabChange }) {
  return (
    <M3NavigationRail>
      <M3NavItem
        icon={<IconChartBar />}
        label="Summary"
        selected={activeTab === "summary"}
        onClick={() => onTabChange("summary")}
      />
      <M3NavItem
        icon={<IconShoppingCart />}
        label="Orders"
        selected={activeTab === "orders"}
      />
      {/* ... */}
    </M3NavigationRail>
  );
}
```

---

### **Phase 4: Kiosk Interface (Priority 3)**

#### 4.1 Goals

- Large touch targets (min 48x48dp)
- High contrast for readability
- Simplified navigation
- Cart optimization

#### 4.2 Touch-Optimized Components

```tsx
// M3 Touch Button (Kiosk)
<M3Button
  variant="filled"
  size="large"
  className="min-h-[48px] min-w-[48px] touch-manipulation"
>
  Add to Cart
</M3Button>
```

---

## 📐 Component Specifications

### **M3 Button Variants**

| Variant          | Use Case                                | Prominence  |
| ---------------- | --------------------------------------- | ----------- |
| **Filled**       | Primary action (Save, Submit)           | High        |
| **Filled Tonal** | Secondary action (Cancel with emphasis) | Medium-High |
| **Elevated**     | Important but not primary (floating)    | Medium      |
| **Outlined**     | Secondary action (Cancel, Back)         | Medium      |
| **Text**         | Tertiary action (Learn more, Skip)      | Low         |

### **M3 Card Types**

| Type         | Use Case                              |
| ------------ | ------------------------------------- |
| **Filled**   | Default content containers            |
| **Elevated** | Important content (stats, highlights) |
| **Outlined** | Less emphasis, grouped content        |

### **Color Usage Guidelines**

```typescript
// Primary: Main brand actions (buttons, links, selected states)
bg - primary, text - primary;

// Primary Container: Highlighted content, chips, badges
bg - primary - container, text - on - primary - container;

// Secondary: Supporting actions, toolbars
bg - secondary, text - secondary;

// Surface: Base backgrounds
bg - surface, bg - surface - container;

// Error/Success/Warning: Semantic states
bg - error - container, bg - success - container, bg - warning - container;
```

---

## 🎯 Implementation Checklist

### **Week 1: Foundation**

- [x] Create design tokens (`tokens.ts`)
- [x] Create M3 globals CSS
- [x] Build base components (Button, Card)
- [x] Install dependencies (clsx, tailwind-merge)
- [ ] Create M3 Table component
- [ ] Create M3 Navigation Rail
- [ ] Create M3 Chips component
- [ ] Create M3 Dialog component

### **Week 2: Admin Section**

- [ ] Migrate Admin Dashboard to M3
- [ ] Convert stats cards to `M3StatsCard`
- [ ] Implement M3 data table
- [ ] Add skeleton loading states
- [ ] Optimize with Server Components
- [ ] Dynamic import XLSX library
- [ ] Migrate Admin Sidebar to M3 Navigation Rail

### **Week 3: Shop Section**

- [ ] Split `shop/manage/page.tsx` into modules
- [ ] Create Shop Navigation Rail
- [ ] Migrate Categories section
- [ ] Migrate Products section
- [ ] Migrate Orders section
- [ ] Add proper empty states
- [ ] Implement virtualization for large lists

### **Week 4: Kiosk + Polish**

- [ ] Migrate Kiosk interface
- [ ] Implement large touch targets
- [ ] Add cart animations
- [ ] Test on tablets/kiosks
- [ ] Accessibility audit (WCAG AAA)
- [ ] Performance audit (Core Web Vitals)
- [ ] Cross-browser testing

---

## 🔧 Code Examples

### **Example 1: Admin Dashboard Stats Section**

```tsx
// app/admin/dashboard/components/StatsSection.tsx
import { M3StatsCard } from "@/components/m3/StatsCard";
import {
  IconCurrencyDollar,
  IconShoppingCart,
  IconPackage,
  IconUsers,
} from "@tabler/icons-react";

interface StatsSectionProps {
  stats: {
    totalRevenue: number;
    totalOrders: number;
    totalStores: number;
    totalProducts: number;
    revenueGrowth: number;
    ordersGrowth: number;
  };
}

export function StatsSection({ stats }: StatsSectionProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <M3StatsCard
        title="Total Revenue"
        value={`฿${stats.totalRevenue.toLocaleString()}`}
        icon={<IconCurrencyDollar size={24} />}
        trend={stats.revenueGrowth}
        trendLabel="vs last period"
        iconColor="success"
      />
      <M3StatsCard
        title="Total Orders"
        value={stats.totalOrders}
        icon={<IconShoppingCart size={24} />}
        trend={stats.ordersGrowth}
        iconColor="primary"
      />
      <M3StatsCard
        title="Active Stores"
        value={stats.totalStores}
        icon={<IconPackage size={24} />}
        iconColor="secondary"
      />
      <M3StatsCard
        title="Products"
        value={stats.totalProducts}
        icon={<IconUsers size={24} />}
        iconColor="tertiary"
      />
    </div>
  );
}
```

### **Example 2: Period Filter (M3 Segmented Button)**

```tsx
// components/admin/PeriodFilter.tsx
import { M3Button } from "@/components/m3/Button";

export function PeriodFilter({ period, onPeriodChange }) {
  const periods = [
    { value: "today", label: "Today" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
  ];

  return (
    <div className="inline-flex bg-surface-container-high rounded-full p-1 gap-1">
      {periods.map(({ value, label }) => (
        <M3Button
          key={value}
          variant={period === value ? "filled" : "text"}
          size="small"
          onClick={() => onPeriodChange(value)}
          className="px-4"
        >
          {label}
        </M3Button>
      ))}
    </div>
  );
}
```

### **Example 3: Server Component Pattern**

```tsx
// app/admin/dashboard/page.tsx (Server Component)
import { getAdminStats, getTopStores, getTopProducts } from "@/lib/data/admin";
import { StatsSection } from "./components/StatsSection";
import { TopStoresSection } from "./components/TopStoresSection";
import { DashboardCharts } from "./components/DashboardCharts";

export default async function AdminDashboardPage() {
  // Fetch data on server (parallel)
  const [stats, topStores, topProducts] = await Promise.all([
    getAdminStats(),
    getTopStores(),
    getTopProducts(),
  ]);

  return (
    <main className="container-m3 py-6 space-y-6">
      <header className="space-y-2">
        <h1 className="text-headline-large text-on-surface">Dashboard</h1>
        <p className="text-body-large text-on-surface-variant">
          Overview of your business performance
        </p>
      </header>

      <StatsSection stats={stats} />
      <DashboardCharts initialData={stats.chartData} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopStoresSection stores={topStores} />
        <TopProductsSection products={topProducts} />
      </div>
    </main>
  );
}
```

---

## 📊 Performance Targets

### **Before Migration**

- 🔴 **Largest Contentful Paint**: 2.8s
- 🔴 **Total Bundle Size**: 450 KB (gzipped)
- 🔴 **Time to Interactive**: 3.2s
- 🔴 **Cumulative Layout Shift**: 0.15

### **After Migration (Target)**

- 🟢 **Largest Contentful Paint**: <1.2s
- 🟢 **Total Bundle Size**: <200 KB (gzipped)
- 🟢 **Time to Interactive**: <1.8s
- 🟢 **Cumulative Layout Shift**: <0.05

### **Optimization Strategies**

1. ✅ **Server Components**: Move data fetching to server
2. ✅ **Code Splitting**: Dynamic imports for heavy libs
3. ✅ **Tree Shaking**: Import only used icons
4. ✅ **Memoization**: React.memo, useMemo, useCallback
5. ✅ **Image Optimization**: next/image with proper sizes
6. ✅ **Font Optimization**: next/font with display: swap

---

## 🎨 Design Principles

### **Material Design 3 Core Tenets**

1. **Personalization**: Adapt colors to user preferences
2. **Accessibility**: WCAG AAA compliance minimum
3. **Expressiveness**: Brand personality through customization
4. **Adaptive**: Responsive to context and device

### **Ocean Wave Brand Integration**

- Primary: Ocean Blue (#0B6BA8)
- Secondary: Teal (#4F6370)
- Tertiary: Mint (#5F5C7D)
- Surfaces: Light blues and whites
- Personality: Clean, professional, trustworthy

---

## 📝 Next Steps

### **Immediate Actions** (This Week)

1. **Create missing M3 components**:

   ```bash
   components/m3/
     Table.tsx
     NavigationRail.tsx
     Chip.tsx
     Dialog.tsx
     TextField.tsx
   ```

2. **Update imports in app**:

   ```typescript
   // Replace globals.css with globals-m3.css
   // app/layout.tsx
   import "./globals-m3.css";
   ```

3. **Start Admin Dashboard migration**:
   - Begin with stats cards (easy win)
   - Then tackle table component
   - Finally optimize with Server Components

### **Developer Workflow**

```bash
# 1. Create feature branch
git checkout -b feature/m3-migration-admin

# 2. Migrate one section at a time
# - StatsCards
# - Charts
# - Tables

# 3. Test accessibility
# - Keyboard navigation
# - Screen reader
# - Color contrast

# 4. Performance test
npm run build
# Check bundle size

# 5. Submit PR with screenshots
```

---

## 📚 Resources

- [Material Design 3 Guidelines](https://m3.material.io)
- [M3 Color System](https://m3.material.io/styles/color/system/overview)
- [M3 Typography](https://m3.material.io/styles/typography/overview)
- [M3 Components](https://m3.material.io/components)
- [Next.js Performance](https://nextjs.org/docs/app/building-your-application/optimizing)
- [WCAG Guidelines](https://www.w3.org/WAI/WCAG22/quickref/)

---

**Ready to start the migration! Let's build a world-class UI. 🚀**
