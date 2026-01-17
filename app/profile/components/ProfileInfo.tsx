///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------

"use client";

import { IconMail, IconShieldCheck, IconCalendar, IconUser } from "@tabler/icons-react";

interface ProfileInfoProps {
  email: string;
  fullName: string | null;
  role: string;
  createdAt: string;
  lastSignIn?: string | null;
}

export function ProfileInfo({
  email,
  fullName,
  role,
  createdAt,
  lastSignIn,
}: ProfileInfoProps) {
  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role.toLowerCase()) {
      case "super_admin":
      case "superadmin":
        return "bg-error-light text-error";
      case "manager":
      case "admin":
        return "bg-warning-light text-warning";
      default:
        return "bg-ocean-foam text-ocean-primary";
    }
  };

  return (
    <div className="space-y-6">
      {/* Basic Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Name */}
        <div className="ocean-card p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-ocean-foam flex items-center justify-center text-ocean-primary">
              <IconUser size={20} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                Full Name
              </p>
              <p className="text-lg font-semibold text-neutral-900 mt-1">
                {fullName || "Not set"}
              </p>
            </div>
          </div>
        </div>

        {/* Email */}
        <div className="ocean-card p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-wave-mint/50 flex items-center justify-center text-wave-teal">
              <IconMail size={20} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                Email
              </p>
              <p className="text-sm font-medium text-neutral-900 mt-1 break-all">
                {email}
              </p>
            </div>
          </div>
        </div>

        {/* Role */}
        <div className="ocean-card p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-success-light flex items-center justify-center text-success">
              <IconShieldCheck size={20} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                Role
              </p>
              <div className="mt-1">
                <span className={`badge ${getRoleBadgeColor(role)}`}>
                  {role.replace(/_/g, " ")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Member Since */}
        <div className="ocean-card p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-warning-light flex items-center justify-center text-warning">
              <IconCalendar size={20} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                Member Since
              </p>
              <p className="text-xs text-neutral-600 mt-1">
                {formatDate(createdAt)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Additional Info */}
      {lastSignIn && (
        <div className="ocean-card p-5">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-2">
            Last Sign In
          </p>
          <p className="text-sm text-neutral-600">
            {formatDate(lastSignIn)}
          </p>
        </div>
      )}
    </div>
  );
}
