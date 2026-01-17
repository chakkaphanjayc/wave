///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { IconArrowLeft, IconUser, IconLock } from "@tabler/icons-react";
import { ProfileInfo } from "./components/ProfileInfo";
import { EditNameForm } from "./components/EditNameForm";
import { ChangePasswordForm } from "./components/ChangePasswordForm";

/**
 * Profile Page Component
 * Allows users to view and edit their profile information
 */
export default async function ProfilePage() {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? "http";

  if (!host) {
    redirect("/admin/login");
  }

  const response = await fetch(`${protocol}://${host}/api/profile/me`, {
    cache: "no-store",
    headers: {
      cookie: headerList.get("cookie") ?? "",
    },
  });

  if (response.status === 401) {
    redirect("/admin/login");
  }

  const payload = await response.json();
  const profile = payload.profile as {
    id: string;
    email: string;
    full_name: string | null;
    role: string;
    created_at: string | null;
    last_sign_in_at: string | null;
  } | null;

  if (!response.ok || !profile) {
    return (
      <div className="min-h-screen bg-neutral-50 py-12">
        <div className="layout-container">
          <div className="max-w-2xl mx-auto">
            <div className="ocean-card p-8 text-center">
              <p className="text-neutral-600">Error loading profile. Please try again later.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const profileData = {
    email: profile.email || "",
    fullName: profile.full_name,
    role: profile.role,
    createdAt: profile.created_at || "",
    lastSignIn: profile.last_sign_in_at,
  };

  return (
    <div className="min-h-screen bg-neutral-50 py-12">
      <div className="layout-container">
        {/* Header */}
        <div className="mb-8">
          <Link 
            href="/admin"
            className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors mb-6"
          >
            <IconArrowLeft size={18} />
            <span className="text-sm font-medium">Back to Dashboard</span>
          </Link>
          
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">
            My Profile
          </h1>
          <p className="text-neutral-600">
            View and manage your account settings and personal information
          </p>
        </div>

        <div className="max-w-4xl mx-auto space-y-8">
          {/* Section 1: Profile Information */}
          <section className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-neutral-200">
              <div className="w-8 h-8 rounded-lg bg-ocean-foam flex items-center justify-center text-ocean-primary">
                <IconUser size={18} />
              </div>
              <h2 className="text-xl font-bold text-neutral-900">
                Account Information
              </h2>
            </div>
            
            <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
              <ProfileInfo {...profileData} />
            </Suspense>
          </section>

          {/* Section 2: Edit Name */}
          <section className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-neutral-200">
              <div className="w-8 h-8 rounded-lg bg-wave-mint/50 flex items-center justify-center text-wave-teal">
                <IconUser size={18} />
              </div>
              <h2 className="text-xl font-bold text-neutral-900">
                Change Full Name
              </h2>
            </div>
            
            <div className="ocean-card p-6 max-w-md">
              <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
                <EditNameForm currentName={profileData.fullName} />
              </Suspense>
            </div>
          </section>

          {/* Section 3: Change Password */}
          <section className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-neutral-200">
              <div className="w-8 h-8 rounded-lg bg-success-light flex items-center justify-center text-success">
                <IconLock size={18} />
              </div>
              <h2 className="text-xl font-bold text-neutral-900">
                Change Password
              </h2>
            </div>
            
            <div className="ocean-card p-6 max-w-md">
              <p className="text-sm text-neutral-600 mb-6">
                Keep your account secure by changing your password regularly.
              </p>
              <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
                <ChangePasswordForm />
              </Suspense>
            </div>
          </section>

          {/* Security Tips */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-neutral-900">
              Security Tips
            </h3>
            <div className="ocean-card p-6 space-y-3">
              <div className="flex gap-3">
                <span className="text-ocean-primary font-bold">✓</span>
                <p className="text-sm text-neutral-700">
                  Use a strong password combining uppercase, lowercase, numbers, and symbols
                </p>
              </div>
              <div className="flex gap-3">
                <span className="text-ocean-primary font-bold">✓</span>
                <p className="text-sm text-neutral-700">
                  Change your password regularly (every 90 days recommended)
                </p>
              </div>
              <div className="flex gap-3">
                <span className="text-ocean-primary font-bold">✓</span>
                <p className="text-sm text-neutral-700">
                  Never share your password with anyone, including support staff
                </p>
              </div>
              <div className="flex gap-3">
                <span className="text-ocean-primary font-bold">✓</span>
                <p className="text-sm text-neutral-700">
                  Sign out from other sessions if you suspect unauthorized access
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
