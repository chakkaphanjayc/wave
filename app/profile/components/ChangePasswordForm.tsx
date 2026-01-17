///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { updatePassword } from "@/app/actions/profile";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const toggleShow = (field: keyof typeof showPasswords) => {
    setShowPasswords((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("All fields are required");
      return;
    }

    setIsLoading(true);
    const result = await updatePassword(
      currentPassword,
      newPassword,
      confirmPassword
    );

    if (result.success) {
      toast.success(result.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      toast.error(result.message);
    }

    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Current Password */}
      <div>
        <label className="label" htmlFor="current-password">
          Current Password
        </label>
        <div className="relative">
          <input
            id="current-password"
            type={showPasswords.current ? "text" : "password"}
            className="input pr-10"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Enter current password"
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => toggleShow("current")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-700"
          >
            {showPasswords.current ? (
              <IconEyeOff size={18} />
            ) : (
              <IconEye size={18} />
            )}
          </button>
        </div>
      </div>

      {/* New Password */}
      <div>
        <label className="label" htmlFor="new-password">
          New Password
        </label>
        <div className="relative">
          <input
            id="new-password"
            type={showPasswords.new ? "text" : "password"}
            className="input pr-10"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password (min 8 characters)"
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => toggleShow("new")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-700"
          >
            {showPasswords.new ? (
              <IconEyeOff size={18} />
            ) : (
              <IconEye size={18} />
            )}
          </button>
        </div>
        {newPassword && newPassword.length < 8 && (
          <p className="text-xs text-error mt-1">
            Password must be at least 8 characters
          </p>
        )}
      </div>

      {/* Confirm Password */}
      <div>
        <label className="label" htmlFor="confirm-password">
          Confirm Password
        </label>
        <div className="relative">
          <input
            id="confirm-password"
            type={showPasswords.confirm ? "text" : "password"}
            className="input pr-10"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => toggleShow("confirm")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-700"
          >
            {showPasswords.confirm ? (
              <IconEyeOff size={18} />
            ) : (
              <IconEye size={18} />
            )}
          </button>
        </div>
        {confirmPassword &&
          newPassword &&
          newPassword !== confirmPassword && (
            <p className="text-xs text-error mt-1">Passwords do not match</p>
          )}
      </div>

      <button
        type="submit"
        disabled={
          isLoading ||
          !currentPassword ||
          !newPassword ||
          !confirmPassword ||
          newPassword !== confirmPassword ||
          newPassword.length < 8
        }
        className="btn-primary"
      >
        {isLoading ? "Updating..." : "Update Password"}
      </button>

      <p className="text-xs text-neutral-500 mt-4">
        ✓ Password must be at least 8 characters
        <br />✓ Passwords must match
      </p>
    </form>
  );
}
