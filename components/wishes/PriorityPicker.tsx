"use client";

import { PRIORITY_CONFIG } from "@/lib/wishes";
import { WISH_PRIORITIES } from "@/lib/validations/wish";
import type { WishPriority } from "@/types/database";

interface PriorityPickerProps {
  value: WishPriority;
  onChange: (priority: WishPriority) => void;
  disabled?: boolean;
  error?: string;
}

export default function PriorityPicker({
  value,
  onChange,
  disabled = false,
  error,
}: PriorityPickerProps) {
  return (
    <div className="space-y-2">
      <div
        role="radiogroup"
        aria-label="Wish priority"
        className="flex flex-wrap gap-2"
      >
        {WISH_PRIORITIES.map((priorityKey) => {
          const meta = PRIORITY_CONFIG[priorityKey];
          const isSelected = value === priorityKey;

          return (
            <button
              key={priorityKey}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(priorityKey)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? "bg-white font-semibold text-background shadow-sm"
                  : "bg-card text-zinc-300 hover:bg-card-hover hover:text-white"
              }`}
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: meta.color }}
                className="h-2 w-2 shrink-0 rounded-full"
              />
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
