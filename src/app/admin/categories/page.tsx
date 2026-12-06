"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { CategoryItem } from "@/types/categories";
import { SearchInput } from "@/components/ui/SearchInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { api } from "@/lib/api";
import { ADMIN_LIMITS, ADMIN_PATTERNS, isValidHttpOrRelativeUrl } from "@/lib/validation";

type CategoryLevel = 1 | 2 | 3;

function buildCategoriesCSV(categories: CategoryItem[]): string {
  const headers = [
    "Category Code",
    "Category Name",
    "Level",
    "Hierarchy Path",
    "Slug",
    "Description",
    "Image URL",
    "Products",
    "Status",
    "Parent Category",
  ];
  const rows = categories.map((c) => [
    `"${String(c.code || "").replace(/"/g, '""')}"`,
    `"${String(c.name || "").replace(/"/g, '""')}"`,
    c.level ?? 1,
    `"${String(c.hierarchyPath || c.name || "").replace(/"/g, '""')}"`,
    `"${String(c.slug || "").replace(/"/g, '""')}"`,
    `"${String(c.description || "").replace(/"/g, '""')}"`,
    `"${String(c.image || "").replace(/"/g, '""')}"`,
    c.productCount ?? 0,
    `"${String(c.status || "")}"`,
    `"${String(c.parentCategory || "None").replace(/"/g, '""')}"`,
  ]);
  return "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
}

function getLevelBadge(level?: number) {
  if (level === 3) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
        Sub-Sub
      </span>
    );
  }
  if (level === 2) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#FFF0E8] text-[#D94B17] border border-[#FFD9CC]">
        Sub Category
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#F4F1EA] text-[#111111] border border-[#E4E0DB]">
      Main
    </span>
  );
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [allCategories, setAllCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [levelFilter, setLevelFilter] = useState<string>("ALL");

  const loadAllHierarchyCategories = useCallback(() => {
    api.categories
      .list({ limit: 500 })
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setAllCategories(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const loadCategories = useCallback(
    (background = false) => {
      if (background) {
        setIsRefreshing(true);
      } else if (categories.length === 0) {
        setLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setApiError(null);
      api.categories
        .list({
          ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        })
        .then((res) => {
          const rows = Array.isArray(res?.data) ? res.data : [];
          setCategories(rows);
          if (!debouncedSearch.trim() && statusFilter === "ALL") {
            setAllCategories(rows);
          }
        })
        .catch((err: unknown) => {
          const message =
            err instanceof Error ? err.message : "Unable to load categories from backend.";
          setApiError(message);
        })
        .finally(() => {
          setLoading(false);
          setIsRefreshing(false);
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debouncedSearch, statusFilter]
  );

  useEffect(() => {
    loadCategories(false);
  }, [loadCategories]);

  useEffect(() => {
    loadAllHierarchyCategories();
  }, [loadAllHierarchyCategories]);

  // Modal / Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<CategoryLevel>(1);
  const [selectedMainId, setSelectedMainId] = useState<string>("");
  const [selectedSubId, setSelectedSubId] = useState<string>("");
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    slug: "",
    description: "",
    image: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const clearFieldError = (field: string) => {
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const mainCategories = useMemo(
    () =>
      allCategories.filter(
        (c) => (c.level === 1 || !c.parentId) && c.id !== editingCategory?.id
      ),
    [allCategories, editingCategory?.id]
  );

  const subCategoriesForSelectedMain = useMemo(
    () =>
      selectedMainId
        ? allCategories.filter(
            (c) => c.parentId === selectedMainId && c.id !== editingCategory?.id
          )
        : [],
    [allCategories, selectedMainId, editingCategory?.id]
  );

  // Filter categories
  const filteredCategories = useMemo(() => {
    return categories.filter((cat) => {
      if (levelFilter !== "ALL" && String(cat.level || 1) !== levelFilter) {
        return false;
      }
      return true;
    });
  }, [categories, levelFilter]);

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setLevelFilter("ALL");
  };

  const handleOpenAdd = () => {
    setEditingCategory(null);
    setSelectedLevel(1);
    setSelectedMainId("");
    setSelectedSubId("");
    setFormData({
      name: "",
      code: "",
      slug: "",
      description: "",
      image: "",
      status: "ACTIVE",
    });
    setFormErrors({});
    setSaveError(null);
    setIsDrawerOpen(true);
  };

  const handleOpenEdit = (category: CategoryItem) => {
    setEditingCategory(category);
    const lvl = (category.level === 3 ? 3 : category.level === 2 ? 2 : 1) as CategoryLevel;
    setSelectedLevel(lvl);

    if (lvl === 1 || !category.parentId) {
      setSelectedMainId("");
      setSelectedSubId("");
    } else if (lvl === 2) {
      setSelectedMainId(category.parentId);
      setSelectedSubId("");
    } else {
      const parentSub = allCategories.find((c) => c.id === category.parentId);
      setSelectedMainId(parentSub?.parentId || "");
      setSelectedSubId(category.parentId);
    }

    setFormData({
      name: category.name,
      code: category.code,
      slug: category.slug,
      description: category.description,
      image: category.image || "",
      status: category.status,
    });
    setFormErrors({});
    setSaveError(null);
    setIsDrawerOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormErrors((prev) => ({ ...prev, image: "Please select a JPEG, PNG, or WebP image." }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormErrors((prev) => ({ ...prev, image: "Image size must be under 5MB." }));
      return;
    }

    setUploadingImage(true);
    clearFieldError("image");
    try {
      const res = await api.media.upload(file);
      if (res?.url) {
        setFormData((prev) => ({ ...prev, image: res.url }));
      }
    } catch (err: any) {
      setFormErrors((prev) => ({
        ...prev,
        image: err?.message || "Failed to upload category image.",
      }));
    } finally {
      setUploadingImage(false);
    }
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    const name = formData.name.trim();
    const code = formData.code.trim().toUpperCase();
    const slug = formData.slug.trim();

    if (!name) errors.name = "Category name is required.";
    else if (name.length > ADMIN_LIMITS.SHORT_TEXT_MAX) errors.name = `Category name cannot exceed ${ADMIN_LIMITS.SHORT_TEXT_MAX} characters.`;

    if (!code) errors.code = "Category code is required.";
    else if (!ADMIN_PATTERNS.CATEGORY_CODE.test(code)) errors.code = "Code must be 2-50 uppercase letters, digits, hyphens, or underscores.";

    if (slug && !ADMIN_PATTERNS.SLUG.test(slug)) {
      errors.slug = "Slug must contain only lowercase letters, numbers, and hyphens.";
    }
    if (formData.image.trim() && !isValidHttpOrRelativeUrl(formData.image)) {
      errors.image = "Please enter a valid HTTP(S) image URL or upload an image.";
    }
    if (formData.description.trim().length > ADMIN_LIMITS.DESCRIPTION_MAX) {
      errors.description = `Description cannot exceed ${ADMIN_LIMITS.DESCRIPTION_MAX} characters.`;
    }

    if (selectedLevel === 2 && !selectedMainId) {
      errors.mainCategory = "Please select a Main Category.";
    }
    if (selectedLevel === 3) {
      if (!selectedMainId) {
        errors.mainCategory = "Please select a Main Category first.";
      }
      if (!selectedSubId) {
        errors.subCategory = "Please select a Sub Category.";
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveError(null);
    if (!validateForm()) return;

    const parentId =
      selectedLevel === 1
        ? ""
        : selectedLevel === 2
          ? selectedMainId
          : selectedSubId;

    const payload = {
      name: formData.name.trim(),
      code: formData.code.trim().toUpperCase(),
      slug:
        formData.slug.trim() ||
        formData.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
      description: formData.description.trim(),
      image: formData.image.trim() || undefined,
      parentId: parentId || undefined,
      parentCategory: parentId || "",
      level: selectedLevel,
      status: formData.status,
    };

    setSaving(true);
    try {
      if (editingCategory) {
        const res = await api.categories.update(editingCategory.id, payload);
        const updatedCat = res?.category;
        if (updatedCat) {
          setCategories((prev) =>
            prev.map((c) => (c.id === editingCategory.id ? { ...c, ...updatedCat } : c))
          );
          setAllCategories((prev) =>
            prev.map((c) => (c.id === editingCategory.id ? { ...c, ...updatedCat } : c))
          );
        }
        showToast(`Category "${payload.name}" updated successfully.`);
      } else {
        const res = await api.categories.create(payload);
        const createdCat = res?.category;
        if (createdCat) {
          setCategories((prev) => [createdCat, ...prev]);
          setAllCategories((prev) => [createdCat, ...prev]);
        }
        showToast(`Category "${payload.name}" created successfully.`);
      }
      setIsDrawerOpen(false);
      loadCategories(true);
      loadAllHierarchyCategories();
    } catch (err: any) {
      setSaveError(err?.message || "Failed to save category.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportCSV = () => {
    if (!filteredCategories.length) return;
    const csvContent = buildCategoriesCSV(filteredCategories);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStr = new Date().toISOString().split("T")[0];
    link.href = url;
    link.setAttribute("download", `affordz_categories_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto box-border min-w-0 px-4 sm:px-5 lg:px-6 pt-3.5 sm:pt-4 pb-8 space-y-4">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111111] text-white px-4 py-3 rounded-[8px] shadow-lg flex items-center gap-3 border border-[#333333] text-xs">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-[#6B6667] hover:text-white"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E4E0DB]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
              Categories
            </h1>
            <span className="px-2 py-0.5 rounded bg-[#F4F1EA] text-[#6B6667] border border-[#E4E0DB] text-xs font-medium tabular-nums">
              {categories.length} Categories
            </span>
            {isRefreshing && (
              <span className="text-[11px] text-[#FF5A1F] font-medium">Syncing...</span>
            )}
          </div>
          <p className="text-xs text-[#6B6667] mt-0.5">
            Manage 3-level marketplace taxonomy: Main Category → Sub Category → Sub-Sub Category with imagery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-9 px-3 rounded-[8px] bg-white border border-[#E4E0DB] text-[#111111] hover:bg-[#F7F7F5] transition-colors flex items-center gap-1.5 text-xs font-medium shadow-xs"
          >
            <span className="material-symbols-outlined text-[18px] text-[#6B6667]">download</span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="h-9 px-3.5 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white transition-colors flex items-center gap-1.5 text-xs font-medium shadow-xs"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search category by name, code, or slug..."
            className="w-full sm:w-80"
          />

          <CustomSelect
            value={levelFilter}
            onChange={setLevelFilter}
            ariaLabel="Filter categories by hierarchy level"
            options={[
              { value: "ALL", label: "All Levels" },
              { value: "1", label: "Main Categories" },
              { value: "2", label: "Sub Categories" },
              { value: "3", label: "Sub-Sub Categories" },
            ]}
          />

          <CustomSelect
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter categories by status"
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "ACTIVE", label: "Active" },
              { value: "INACTIVE", label: "Inactive" },
            ]}
          />

          {(searchTerm || statusFilter !== "ALL" || levelFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 px-2.5 rounded-[8px] text-[#6B6667] hover:text-[#111111] hover:bg-[#F4F1EA] transition-colors flex items-center gap-1 text-xs font-medium"
            >
              <span className="material-symbols-outlined text-[16px]">filter_alt_off</span>
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="text-right text-[#6B6667] text-xs">
          Showing <span className="font-semibold text-[#111111]">{filteredCategories.length}</span> of {categories.length} categories
        </div>
      </div>

      {/* Error Banner */}
      {apiError && (
        <div className="p-3.5 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] flex items-center justify-between gap-2 text-xs text-[#B91C1C]">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => loadCategories(false)}
            className="h-7 px-3 rounded-[6px] bg-white border border-[#FECACA] font-medium hover:bg-[#FEF2F2]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Categories Data Table */}
      <div className="bg-white border border-[#E4E0DB] rounded-[10px] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-xs font-medium text-[#6B6667]">
                <th className="px-4 sm:px-5 py-0 font-medium">Code</th>
                <th className="px-4 py-0 font-medium">Category</th>
                <th className="px-4 py-0 font-medium">Level</th>
                <th className="px-4 py-0 font-medium">Hierarchy Path</th>
                <th className="px-4 py-0 font-medium">Slug</th>
                <th className="px-4 py-0 font-medium text-right">Products</th>
                <th className="px-4 py-0 font-medium text-center">Status</th>
                <th className="px-4 sm:px-5 py-0 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E0DB] text-[13px] text-[#111111]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-xs text-[#6B6667]">
                    Loading marketplace categories...
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-[#6B6667]">
                    <p className="font-medium text-[#111111]">No categories found</p>
                    <p className="text-xs text-[#6B6667] mt-1">Try adjusting your search criteria</p>
                  </td>
                </tr>
              ) : (
                filteredCategories.map((cat) => (
                  <tr key={cat.id} className="h-14 hover:bg-[#F7F7F5]/50 transition-colors">
                    <td className="px-4 sm:px-5 py-0 font-mono text-xs font-medium text-[#111111] whitespace-nowrap">
                      {cat.code}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        {cat.image ? (
                          <img
                            src={cat.image}
                            alt={cat.name}
                            className="w-9 h-9 rounded-[6px] object-cover border border-[#E4E0DB] shrink-0 bg-[#F7F7F5]"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-[6px] border border-[#E4E0DB] bg-[#F7F7F5] flex items-center justify-center shrink-0 text-[#6B6667]">
                            <span className="material-symbols-outlined text-[16px]">image</span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="font-medium text-[#111111] block truncate">
                            {cat.name}
                          </span>
                          <p className="text-[11px] text-[#6B6667] line-clamp-1 max-w-xs">
                            {cat.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-0 whitespace-nowrap">
                      {getLevelBadge(cat.level)}
                    </td>
                    <td className="px-4 py-0 text-xs text-[#6B6667] whitespace-nowrap">
                      {cat.hierarchyPath || (cat.parentCategory ? `${cat.parentCategory} → ${cat.name}` : cat.name)}
                    </td>
                    <td className="px-4 py-0 font-mono text-xs text-[#6B6667] whitespace-nowrap">
                      {cat.slug}
                    </td>
                    <td className="px-4 py-0 font-semibold text-[#111111] text-right tabular-nums whitespace-nowrap">
                      {cat.productCount}
                    </td>
                    <td className="px-4 py-0 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                          cat.status === "ACTIVE"
                            ? "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]"
                            : "bg-[#F7F7F5] text-[#6B6667] border-[#E4E0DB]"
                        }`}
                      >
                        {cat.status === "ACTIVE" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 sm:px-5 py-0 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cat)}
                        className="text-xs font-medium text-[#FF5A1F] hover:text-[#D94B17] hover:bg-[#FFF0E8] px-2 py-1 rounded transition-colors"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Drawer */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px] transition-opacity"
          onClick={() => !saving && setIsDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] h-full bg-white border-l border-[#E4E0DB] flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
          >
            {/* Drawer Header */}
            <div className="h-16 px-5 border-b border-[#E4E0DB] flex items-center justify-between shrink-0">
              <h2 className="text-[17px] font-semibold text-[#111111]">
                {editingCategory ? "Edit Category" : "Add New Category"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setIsDrawerOpen(false)}
                className="p-1 rounded-[6px] text-[#6B6667] hover:text-[#111111] hover:bg-[#F4F1EA] disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Drawer Form */}
            <form onSubmit={handleSaveCategory} className="flex-1 overflow-y-auto p-5 space-y-4">
              {saveError && (
                <div className="p-3 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DA1E28]">
                  {saveError}
                </div>
              )}

              {/* Level Selector */}
              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1.5">
                  Category Hierarchy Level <span className="text-[#DA1E28]">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { lvl: 1 as CategoryLevel, label: "Main Category", hint: "e.g. Men" },
                    { lvl: 2 as CategoryLevel, label: "Sub Category", hint: "e.g. Shirts" },
                    { lvl: 3 as CategoryLevel, label: "Sub-Sub", hint: "e.g. Cotton Shirts" },
                  ].map((opt) => (
                    <button
                      key={opt.lvl}
                      type="button"
                      onClick={() => {
                        setSelectedLevel(opt.lvl);
                        if (opt.lvl === 1) {
                          setSelectedMainId("");
                          setSelectedSubId("");
                        } else if (opt.lvl === 2) {
                          setSelectedSubId("");
                        }
                        clearFieldError("mainCategory");
                        clearFieldError("subCategory");
                      }}
                      className={`p-2 rounded-[8px] border text-left transition-all ${
                        selectedLevel === opt.lvl
                          ? "border-[#FF5A1F] bg-[#FFF0E8] text-[#D94B17]"
                          : "border-[#E4E0DB] bg-[#F7F7F5] text-[#111111] hover:bg-white"
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="text-[10px] text-[#6B6667]">{opt.hint}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cascading Parent Selectors */}
              {selectedLevel >= 2 && (
                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Main Category <span className="text-[#DA1E28]">*</span>
                  </label>
                  <CustomSelect
                    fullWidth
                    value={selectedMainId}
                    onChange={(val) => {
                      setSelectedMainId(val);
                      setSelectedSubId("");
                      clearFieldError("mainCategory");
                      clearFieldError("subCategory");
                    }}
                    error={Boolean(formErrors.mainCategory)}
                    placeholder="Select Main Category (e.g. Men, Women)..."
                    ariaLabel="Main Category"
                    options={mainCategories.map((c) => ({
                      value: c.id,
                      label: c.name,
                      description: c.code,
                    }))}
                  />
                  {formErrors.mainCategory && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">{formErrors.mainCategory}</p>
                  )}
                </div>
              )}

              {selectedLevel === 3 && (
                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Sub Category <span className="text-[#DA1E28]">*</span>
                  </label>
                  <CustomSelect
                    fullWidth
                    disabled={!selectedMainId}
                    value={selectedSubId}
                    onChange={(val) => {
                      setSelectedSubId(val);
                      clearFieldError("subCategory");
                    }}
                    error={Boolean(formErrors.subCategory)}
                    placeholder={
                      selectedMainId
                        ? "Select Sub Category (e.g. Shirts, Pants)..."
                        : "Select a Main Category first..."
                    }
                    ariaLabel="Sub Category"
                    options={subCategoriesForSelectedMain.map((c) => ({
                      value: c.id,
                      label: c.name,
                      description: c.code,
                    }))}
                  />
                  {formErrors.subCategory && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">{formErrors.subCategory}</p>
                  )}
                </div>
              )}

              {/* Category Image Upload */}
              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1.5">
                  Category Image
                </label>
                <div className="p-3 rounded-[8px] border border-[#E4E0DB] bg-[#FAF8F5] flex items-start gap-3">
                  {formData.image ? (
                    <div className="relative w-16 h-16 rounded-[8px] overflow-hidden border border-[#E4E0DB] bg-white shrink-0">
                      <img
                        src={formData.image}
                        alt={formData.name || "Category image"}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, image: "" }))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-[#DA1E28]"
                        title="Remove image"
                      >
                        <span className="material-symbols-outlined text-[11px]">close</span>
                      </button>
                    </div>
                  ) : (
                    <label className="w-16 h-16 rounded-[8px] border border-dashed border-[#D0CBC4] hover:border-[#FF5A1F] bg-white flex flex-col items-center justify-center cursor-pointer shrink-0 text-[#6B6667] hover:text-[#FF5A1F] transition-colors">
                      {uploadingImage ? (
                        <span className="material-symbols-outlined text-[18px] animate-spin text-[#FF5A1F]">
                          progress_activity
                        </span>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-[18px]">add_photo_alternate</span>
                          <span className="text-[9px] font-medium mt-0.5">Upload</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  )}

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <input
                      type="url"
                      value={formData.image}
                      onChange={(e) => {
                        setFormData({ ...formData, image: e.target.value });
                        clearFieldError("image");
                      }}
                      placeholder="https://... or click Upload"
                      className="w-full h-8 px-2.5 bg-white border border-[#E4E0DB] rounded-[6px] text-xs font-mono text-[#111111] focus:outline-none focus:border-[#FF5A1F]"
                    />
                    <p className="text-[10px] text-[#6B6667]">
                      Supports JPEG, PNG, WebP (max 5MB) for all category levels.
                    </p>
                    {formErrors.image && (
                      <p className="text-[11px] text-[#DA1E28]">{formErrors.image}</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Category Name <span className="text-[#DA1E28]">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    if (e.target.value.trim()) clearFieldError("name");
                  }}
                  placeholder={
                    selectedLevel === 1
                      ? "e.g. Men"
                      : selectedLevel === 2
                        ? "e.g. Shirts"
                        : "e.g. Cotton Shirts"
                  }
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-xs text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
                {formErrors.name && (
                  <p className="text-[11px] text-[#DA1E28] mt-1">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Category Code <span className="text-[#DA1E28]">*</span>
                </label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => {
                    setFormData({ ...formData, code: e.target.value.toUpperCase() });
                    if (e.target.value.trim()) clearFieldError("code");
                  }}
                  placeholder="e.g. CAT-MEN-SHIRT-COT"
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-xs font-mono text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
                {formErrors.code && (
                  <p className="text-[11px] text-[#DA1E28] mt-1">{formErrors.code}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="e.g. men-cotton-shirts (auto-generated if blank)"
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-xs font-mono text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Category merchandising details..."
                  className="w-full p-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-xs text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Status
                </label>
                <CustomSelect<"ACTIVE" | "INACTIVE">
                  fullWidth
                  value={formData.status}
                  onChange={(val) => setFormData({ ...formData, status: val })}
                  ariaLabel="Category Status"
                  options={[
                    { value: "ACTIVE", label: "Active" },
                    { value: "INACTIVE", label: "Inactive" },
                  ]}
                />
              </div>

              <div className="pt-4 border-t border-[#E4E0DB] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsDrawerOpen(false)}
                  className="px-3.5 py-2 rounded-[8px] border border-[#E4E0DB] bg-white text-xs font-medium text-[#111111] hover:bg-[#F7F7F5] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-4 py-2 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium transition-colors disabled:opacity-50"
                >
                  {saving
                    ? editingCategory
                      ? "Updating..."
                      : "Saving..."
                    : editingCategory
                      ? "Update Category"
                      : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
