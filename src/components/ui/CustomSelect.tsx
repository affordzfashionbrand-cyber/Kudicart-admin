"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CustomSelectOption<T extends string | number = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface CustomSelectProps<T extends string | number = string> {
  value: T;
  onChange: (value: T) => void;
  options: CustomSelectOption<T>[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
  error?: boolean;
  fullWidth?: boolean;
}

/**
 * Accessible custom dropdown replacing raw native <select> elements across the Admin UI.
 */
export function CustomSelect<T extends string | number = string>({
  value,
  onChange,
  options,
  placeholder = "Select option...",
  disabled = false,
  className,
  buttonClassName,
  menuClassName,
  ariaLabel,
  error = false,
  fullWidth = false,
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-block", fullWidth ? "w-full" : "w-auto", className)}
    >
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        className={cn(
          "h-9 px-3 pr-8 rounded-[8px] border text-xs font-medium text-left flex items-center justify-between gap-2 transition-all focus:outline-none select-none",
          fullWidth ? "w-full" : "min-w-[140px]",
          disabled
            ? "bg-[#F4F1EA] border-[#E4E0DB] text-[#6B6667] cursor-not-allowed opacity-70"
            : isOpen
              ? "bg-white border-[#FF5A1F] ring-1 ring-[#FF5A1F] text-[#111111]"
              : "bg-[#F7F7F5] hover:bg-white border-[#E4E0DB] hover:border-[#CFC9C2] text-[#111111] cursor-pointer",
          error && "border-[#DA1E28] focus:border-[#DA1E28] focus:ring-[#DA1E28]",
          buttonClassName
        )}
      >
        <span className={cn("truncate", !selectedOption && "text-[#6B6667] font-normal")}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-[#6B6667] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-150",
            isOpen && "rotate-180 text-[#FF5A1F]"
          )}
        />
      </button>

      {isOpen && (
        <div
          id={listId}
          role="listbox"
          className={cn(
            "absolute left-0 mt-1.5 min-w-full w-max max-w-[280px] bg-white border border-[#E4E0DB] rounded-[10px] shadow-lg py-1 z-50 max-h-64 overflow-y-auto",
            fullWidth && "w-full max-w-none",
            menuClassName
          )}
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-[#6B6667]">No options available</div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2.5 transition-colors",
                    opt.disabled
                      ? "text-[#9CA3AF] cursor-not-allowed"
                      : isSelected
                        ? "bg-[#FFF0E8] text-[#D94B17] font-semibold"
                        : "text-[#111111] hover:bg-[#F7F7F5] font-medium"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{opt.label}</div>
                    {opt.description && (
                      <div className="text-[10px] text-[#6B6667] font-normal truncate mt-0.5">
                        {opt.description}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#FF5A1F] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
