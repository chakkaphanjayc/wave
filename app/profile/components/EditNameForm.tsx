///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { updateFullName } from "@/app/actions/profile";

interface EditNameFormProps {
  currentName: string | null;
}

export function EditNameForm({ currentName }: EditNameFormProps) {
  const [name, setName] = useState(currentName || "");
  const [isLoading, setIsLoading] = useState(false);
  const [hasChanged, setHasChanged] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    setHasChanged(newName !== currentName);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!hasChanged) {
      toast.info("No changes to save");
      return;
    }

    if (name.trim().length === 0) {
      toast.error("Name cannot be empty");
      return;
    }

    setIsLoading(true);
    const result = await updateFullName(name);

    if (result.success) {
      toast.success(result.message);
      setHasChanged(false);
    } else {
      toast.error(result.message);
    }

    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label" htmlFor="fullname">
          Full Name
        </label>
        <input
          id="fullname"
          type="text"
          className="input"
          value={name}
          onChange={handleChange}
          placeholder="Enter your full name"
          disabled={isLoading}
        />
      </div>

      <button
        type="submit"
        disabled={!hasChanged || isLoading}
        className="btn-primary"
      >
        {isLoading ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
