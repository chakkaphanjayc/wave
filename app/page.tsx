import Link from "next/link";
import { IconArrowRight, IconRipple, IconBolt, IconShieldCheck } from "@tabler/icons-react";

export default function Home() {
  return (
    <div className="relative min-h-screen bg-neutral-50">
      {/* Subtle Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-ocean-foam/40 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-wave-mint/20 rounded-full blur-3xl translate-y-1/3 -translate-x-1/4" />
      </div>

      {/* Navigation */}
      <header className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-lg border-b border-neutral-200/50">
        <div className="layout-container h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 bg-ocean-gradient rounded-lg flex items-center justify-center">
              <IconRipple size={20} className="text-white" />
            </div>
            <span className="text-lg font-semibold text-neutral-900">Wave</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link href="/admin/shops" className="btn-ghost">
              Dashboard
            </Link>
            <Link href="/admin/login" className="btn-primary">
              Sign In
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 pt-32 pb-24">
        <div className="layout-container">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-ocean-foam text-ocean-primary text-sm font-medium mb-8">
              <span className="w-1.5 h-1.5 bg-ocean-primary rounded-full animate-pulse-subtle" />
              Streamline your business workflow
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-neutral-900 leading-tight tracking-tight mb-6">
              Modern Shop
              <br />
              <span className="text-ocean-primary">Management System</span>
            </h1>

            <p className="text-lg text-neutral-600 leading-relaxed mb-10 max-w-xl mx-auto">
              All-in-one platform for menu management, inventory tracking, and seamless kiosk operations.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/admin/shops" className="btn-primary py-3 px-8 text-base group">
                Get Started
                <IconArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link href="/admin/login" className="btn-secondary py-3 px-8 text-base">
                Sign In
              </Link>
            </div>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-24 max-w-5xl mx-auto">
            <article className="ocean-card p-6 hover-lift">
              <div className="w-12 h-12 rounded-xl bg-ocean-foam flex items-center justify-center text-ocean-primary mb-5">
                <IconBolt size={24} />
              </div>
              <h3 className="text-lg font-semibold text-neutral-900 mb-2">
                Real-time Sync
              </h3>
              <p className="text-neutral-600 text-sm leading-relaxed">
                Changes propagate instantly across all kiosks and staff dashboards.
              </p>
            </article>

            <article className="ocean-card p-6 hover-lift">
              <div className="w-12 h-12 rounded-xl bg-wave-mint/50 flex items-center justify-center text-wave-teal mb-5">
                <IconRipple size={24} />
              </div>
              <h3 className="text-lg font-semibold text-neutral-900 mb-2">
                Fluid Experience
              </h3>
              <p className="text-neutral-600 text-sm leading-relaxed">
                Clean, responsive interface designed for speed and ease of use.
              </p>
            </article>

            <article className="ocean-card p-6 hover-lift">
              <div className="w-12 h-12 rounded-xl bg-success-light flex items-center justify-center text-success mb-5">
                <IconShieldCheck size={24} />
              </div>
              <h3 className="text-lg font-semibold text-neutral-900 mb-2">
                Secure Access
              </h3>
              <p className="text-neutral-600 text-sm leading-relaxed">
                Role-based permissions and audit logs keep operations safe.
              </p>
            </article>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-neutral-200 py-8">
        <div className="layout-container">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-neutral-500">
            <div className="flex items-center gap-2">
              <IconRipple size={16} className="text-ocean-primary" />
              <span>Wave System © 2026</span>
            </div>
            <div className="flex gap-6">
              <Link href="/admin" className="hover:text-neutral-900 transition-colors">Admin</Link>
              <Link href="/shop" className="hover:text-neutral-900 transition-colors">Shop</Link>
              <Link href="/kiosk" className="hover:text-neutral-900 transition-colors">Kiosk</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
