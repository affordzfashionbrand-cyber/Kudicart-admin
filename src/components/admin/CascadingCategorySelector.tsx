"use client";

import React, { useMemo } from "react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import type { CategoryItem } from "@/types/categories";

interface CascadingCategorySelectorProps {
  categories: CategoryItem[];
  value: string;
  onChange: (categoryId: string, selectedCategory?: CategoryItem) => void;
  error?: boolean;
  allowIntermediateSelection?: boolean;
  disabled?: boolean;
}

/**
 * Enforces the 3-level category selection flow:
 * Main Category (Level 1) -> Sub Category (Level 2) -> Sub-Sub Category (Level 3).
 */
export function CascadingCategorySelector({
  categories,
  value,
  onChange,
  error = false,
  allowIntermediateSelection = true,
  disabled = false,
}: CascadingCategorySelectorProps) {
  const byId = useMemo(() => {
    const map = new Map<string, CategoryItem>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  // Resolve current Main, Sub, and Sub-Sub IDs from `value`
  const { selectedMainId, selectedSubId, selectedSubSubId } = useMemo(() => {
    if (!value) {
      return { selectedMainId: "", selectedSubId: "", selectedSubSubId: "" };
    }
    const current = byId.get(value);
    if (!current) {
      return { selectedMainId: "", selectedSubId: "", selectedSubSubId: "" };
    }
    const level = current.level || (current.parentId ? 2 : 1);
    if (level === 1 || !current.parentId) {
      return { selectedMainId: current.id, selectedSubId: "", selectedSubSubId: "" };
    }
    const parent = byId.get(current.parentId);
    if (!parent || !parent.parentId || (parent.level || 1) === 1) {
      return {
        selectedMainId: parent?.id || "",
        selectedSubId: current.id,
        selectedSubSubId: "",
      };
    }
    return {
      selectedMainId: parent.parentId,
      selectedSubId: parent.id,
      selectedSubSubId: current.id,
    };
  }, [value, byId]);

  const mainCategories = useMemo(
    () => categories.filter((c) => (c.level || 1) === 1 || !c.parentId),
    [categories]
  );

  const subCategories = useMemo(
    () =>
      selectedMainId
        ? categories.filter((c) => c.parentId === selectedMainId)
        : [],
    [categories, selectedMainId]
  );

  const subSubCategories = useMemo(
    () =>
      selectedSubId
        ? categories.filter((c) => c.parentId === selectedSubId)
        : [],
    [categories, selectedSubId]
  );

  const handleMainChange = (newMainId: string) => {
    const children = categories.filter((c) => c.parentId === newMainId);
    if (children.length === 0 || allowIntermediateSelection) {
      onChange(newMainId, byId.get(newMainId));
    } else {
      onChange("", undefined);
    }
  };

  const handleSubChange = (newSubId: string) => {
    if (!newSubId) {
      if (allowIntermediateSelection && selectedMainId) {
        onChange(selectedMainId, byId.get(selectedMainId));
      } else {
        onChange("", undefined);
      }
      return;
    }
    const children = categories.filter((c) => c.parentId === newSubId);
    if (children.length === 0 || allowIntermediateSelection) {
      onChange(newSubId, byId.get(newSubId));
    } else {
      onChange("", undefined);
    }
  };

  const handleSubSubChange = (newSubSubId: string) => {
    if (!newSubSubId) {
      if (allowIntermediateSelection && selectedSubId) {
        onChange(selectedSubId, byId.get(selectedSubId));
      } else {
        onChange("", undefined);
      }
      return;
    }
    onChange(newSubSubId, byId.get(newSubSubId));
  };

  return (
    <div className="space-y-2.5">
      <div>
        <label className="block text-[11px] font-medium text-[#6B6667] mb-1">
          Main Category <span className="text-[#DA1E28]">*</span>
        </label>
        <CustomSelect
          fullWidth
          disabled={disabled}
          value={selectedMainId}
          onChange={handleMainChange}
          error={error && !selectedMainId}
          placeholder="Select Main Category (e.g. Men, Women)..."
          ariaLabel="Main Category"
          options={mainCategories.map((c) => ({
            value: c.id,
            label: c.name,
            description: c.code,
          }))}
        />
      </div>

      {selectedMainId && subCategories.length > 0 && (
        <div>
          <label className="block text-[11px] font-medium text-[#6B6667] mb-1">
            Sub Category { !allowIntermediateSelection && <span className="text-[#DA1E28]">*</span> }
          </label>
          <CustomSelect
            fullWidth
            disabled={disabled}
            value={selectedSubId}
            onChange={handleSubChange}
            error={error && !selectedSubId}
            placeholder="Select Sub Category (e.g. Shirts, Pants)..."
            ariaLabel="Sub Category"
            options={[
              ...(allowIntermediateSelection
                ? [{ value: "", label: "All / Main Category Only" }]
                : []),
              ...subCategories.map((c) => ({
                value: c.id,
                label: c.name,
                description: c.code,
              })),
            ]}
          />
        </div>
      )}

      {selectedSubId && subSubCategories.length > 0 && (
        <div>
          <label className="block text-[11px] font-medium text-[#6B6667] mb-1">
            Sub-Sub Category { !allowIntermediateSelection && <span className="text-[#DA1E28]">*</span> }
          </label>
          <CustomSelect
            fullWidth
            disabled={disabled}
            value={selectedSubSubId}
            onChange={handleSubSubChange}
            error={error && !selectedSubSubId}
            placeholder="Select Sub-Sub Category (e.g. Cotton Shirts)..."
            ariaLabel="Sub-Sub Category"
            options={[
              ...(allowIntermediateSelection
                ? [{ value: "", label: "All / Sub Category Only" }]
                : []),
              ...subSubCategories.map((c) => ({
                value: c.id,
                label: c.name,
                description: c.code,
              })),
            ]}
          />
        </div>
      )}
    </div>
  );
}
