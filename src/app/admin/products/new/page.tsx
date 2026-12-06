"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CascadingCategorySelector } from "@/components/admin/CascadingCategorySelector";
import { api, ApiError } from "@/lib/api";
import { ADMIN_LIMITS, ADMIN_PATTERNS, isValidHttpOrRelativeUrl } from "@/lib/validation";
import type { CategoryItem } from "@/types/categories";
import type { CreateDarkStoreProductInput, DarkStoreHub, ProductColor } from "@/types/products";

const AVAILABLE_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free Size"];

const PRESET_COLORS: ProductColor[] = [
  { name: "Raw Honey Silk", hex: "#D4AF37" },
  { name: "Royal Berry Red", hex: "#881337" },
  { name: "Emerald Forest", hex: "#064E3B" },
  { name: "Midnight Obsidian", hex: "#111111" },
  { name: "Ivory Pearl", hex: "#F5F2EB" },
  { name: "Kashmir Saffron", hex: "#D97706" },
  { name: "Indigo Night", hex: "#1E1B4B" },
  { name: "Blush Rose", hex: "#BE185D" },
];

interface CategoryOption {
  id: string;
  name: string;
  slug?: string;
  parentCategory?: string | null;
}

export default function AddDarkStoreProductPage() {
  const router = useRouter();

  // Form state
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("Affordz Official Store");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [darkStoreHubId, setDarkStoreHubId] = useState("");
  const [price, setPrice] = useState<string>("");
  const [originalPrice, setOriginalPrice] = useState<string>("");
  const [stockQuantity, setStockQuantity] = useState<string>("25");
  const [readyToShip, setReadyToShip] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(["S", "M", "L", "XL"]);
  const [fabric, setFabric] = useState("");
  const [origin, setOrigin] = useState("");
  const [image, setImage] = useState("");
  const [altText, setAltText] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);

  // Colours / Atelier Shade state
  const [colors, setColors] = useState<ProductColor[]>([
    { name: "Raw Honey Silk", hex: "#D4AF37" },
    { name: "Royal Berry Red", hex: "#881337" },
    { name: "Emerald Forest", hex: "#064E3B" },
  ]);
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#881337");

  // Garment Specifications & Matrix state
  const [silhouette, setSilhouette] = useState("");
  const [neckline, setNeckline] = useState("");
  const [sleeveLength, setSleeveLength] = useState("");
  const [lining, setLining] = useState("");
  const [transparency, setTransparency] = useState("");
  const [ornamentation, setOrnamentation] = useState("");
  const [occasion, setOccasion] = useState("");
  const [careProtocol, setCareProtocol] = useState("");
  const [certification, setCertification] = useState("");
  const [fabricDensity, setFabricDensity] = useState("");

  // Metadata loaders
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [hubs, setHubs] = useState<DarkStoreHub[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // Upload state
  const [uploadingPrimary, setUploadingPrimary] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Per-colorway upload states
  const [uploadingColorPrimary, setUploadingColorPrimary] = useState<Record<number, boolean>>({});
  const [uploadingColorGallery, setUploadingColorGallery] = useState<Record<number, boolean>>({});
  const [colorUploadError, setColorUploadError] = useState<Record<number, string | null>>({});

  // Form submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const clearValidationError = (field: string) => {
    setValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Fetch categories and active hubs on mount
  useEffect(() => {
    let isMounted = true;
    setLoadingMeta(true);

    Promise.all([
      api.categories.list().catch(() => ({ data: [] })),
      api.hubs.list().catch(() => ({ data: [] })),
    ])
      .then(([catRes, hubRes]) => {
        if (!isMounted) return;
        const catList: CategoryItem[] = Array.isArray(catRes?.data) ? catRes.data : [];
        setCategories(catList);
        if (catList.length > 0) {
          const leafOrFirst = catList.find((c) => (c.level || 1) === 3) || catList[0];
          setCategoryId(leafOrFirst.id);
        }

        const hubList: DarkStoreHub[] = hubRes?.data || [];
        setHubs(hubList);
        if (hubList.length > 0) {
          setDarkStoreHubId(hubList[0].id);
        }
      })
      .finally(() => {
        if (isMounted) setLoadingMeta(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Computed discount
  const discountInfo = useMemo(() => {
    const sp = parseFloat(price);
    const mrp = parseFloat(originalPrice);
    if (!isNaN(sp) && !isNaN(mrp) && mrp > sp && sp > 0) {
      const pct = Math.round(((mrp - sp) / mrp) * 100);
      const savings = mrp - sp;
      return { pct, savings, label: `${pct}% OFF` };
    }
    return null;
  }, [price, originalPrice]);

  // Size chip toggle
  const toggleSize = (size: string) => {
    setSelectedSizes((prev) => {
      const next = prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size];
      if (next.length > 0) clearValidationError("sizes");
      return next;
    });
  };

  // Colorway handlers
  const handleTogglePresetColor = (preset: ProductColor) => {
    setColors((prev) => {
      const exists = prev.some((c) => c.name.toLowerCase() === preset.name.toLowerCase());
      if (exists) {
        if (prev.length <= 1) return prev; // Keep at least one colorway
        return prev.filter((c) => c.name.toLowerCase() !== preset.name.toLowerCase());
      }
      return [...prev, preset];
    });
  };

  const handleAddCustomColor = () => {
    if (!customColorName.trim()) return;
    const trimmed = customColorName.trim();
    if (!colors.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setColors((prev) => [...prev, { name: trimmed, hex: customColorHex.trim() || "#111111" }]);
    }
    setCustomColorName("");
  };

  const handleRemoveColor = (nameToRemove: string) => {
    if (colors.length <= 1) return; // Keep at least one
    setColors((prev) => prev.filter((c) => c.name !== nameToRemove));
  };

  const handleUpdateColorField = (index: number, field: keyof ProductColor, value: any) => {
    setColors((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c))
    );
  };

  // Colorway primary image upload handler
  const handleColorPrimaryUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setColorUploadError((prev) => ({ ...prev, [index]: "Please select a valid image (JPEG, PNG, WebP)." }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setColorUploadError((prev) => ({ ...prev, [index]: "Image file size must be less than 5MB." }));
      return;
    }

    setUploadingColorPrimary((prev) => ({ ...prev, [index]: true }));
    setColorUploadError((prev) => ({ ...prev, [index]: null }));

    try {
      const res = await api.media.upload(file);
      if (res?.url) {
        handleUpdateColorField(index, "image", res.url);
      }
    } catch (err: any) {
      setColorUploadError((prev) => ({ ...prev, [index]: err?.message || "Failed to upload shade image." }));
    } finally {
      setUploadingColorPrimary((prev) => ({ ...prev, [index]: false }));
    }
  };

  // Colorway gallery images upload handler
  const handleColorGalleryUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingColorGallery((prev) => ({ ...prev, [index]: true }));
    setColorUploadError((prev) => ({ ...prev, [index]: null }));

    try {
      const uploadPromises = Array.from(files).map((file) => {
        if (!file.type.startsWith("image/")) {
          throw new Error(`File ${file.name} is not a valid image.`);
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`File ${file.name} exceeds 5MB size limit.`);
        }
        return api.media.upload(file);
      });

      const results = await Promise.all(uploadPromises);
      const newUrls = results.map((r) => r.url).filter(Boolean);
      setColors((prev) =>
        prev.map((c, i) => {
          if (i === index) {
            const currentGallery = Array.isArray(c.galleryImages) ? c.galleryImages : [];
            return { ...c, galleryImages: [...currentGallery, ...newUrls] };
          }
          return c;
        })
      );
    } catch (err: any) {
      setColorUploadError((prev) => ({ ...prev, [index]: err?.message || "Failed to upload shade gallery." }));
    } finally {
      setUploadingColorGallery((prev) => ({ ...prev, [index]: false }));
    }
  };

  // Remove single gallery image from a colorway
  const handleRemoveColorGalleryImage = (colorIndex: number, imageIndex: number) => {
    setColors((prev) =>
      prev.map((c, i) => {
        if (i === colorIndex) {
          const currentGallery = Array.isArray(c.galleryImages) ? c.galleryImages : [];
          return {
            ...c,
            galleryImages: currentGallery.filter((_, gIdx) => gIdx !== imageIndex),
          };
        }
        return c;
      })
    );
  };

  // Primary image upload handler
  const handlePrimaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setUploadError("Please select a valid image file (JPEG, PNG, WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image file size must be less than 5MB.");
      return;
    }

    setUploadingPrimary(true);
    setUploadError(null);

    try {
      const res = await api.media.upload(file);
      if (res?.url) {
        setImage(res.url);
        clearValidationError("image");
        if (!altText) {
          setAltText(title ? `${title} product photo` : "Affordz Dark Store apparel product");
          clearValidationError("altText");
        }
      }
    } catch (err: any) {
      setUploadError(err?.message || "Failed to upload image to Supabase Storage.");
    } finally {
      setUploadingPrimary(false);
    }
  };

  // Gallery image upload handler
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingGallery(true);
    setUploadError(null);

    try {
      const uploadPromises = Array.from(files).map((file) => {
        if (!file.type.startsWith("image/")) {
          throw new Error(`File ${file.name} is not a valid image.`);
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`File ${file.name} exceeds the 5MB size limit.`);
        }
        return api.media.upload(file);
      });

      const results = await Promise.all(uploadPromises);
      const newUrls = results.map((r) => r.url).filter(Boolean);
      setGalleryImages((prev) => [...prev, ...newUrls]);
    } catch (err: any) {
      setUploadError(err?.message || "Failed to upload gallery images.");
    } finally {
      setUploadingGallery(false);
    }
  };

  // Remove gallery image
  const removeGalleryImage = (indexToRemove: number) => {
    setGalleryImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Form validation
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!title.trim()) {
      errors.title = "Product title is required.";
    } else if (title.trim().length > ADMIN_LIMITS.TITLE_MAX) {
      errors.title = `Product title cannot exceed ${ADMIN_LIMITS.TITLE_MAX} characters.`;
    }
    if (!description.trim()) {
      errors.description = "Product description is required.";
    } else if (description.trim().length > ADMIN_LIMITS.DESCRIPTION_MAX) {
      errors.description = `Description cannot exceed ${ADMIN_LIMITS.DESCRIPTION_MAX} characters.`;
    }
    if (!categoryId) {
      errors.categoryId = "Please select a category.";
    }
    if (!darkStoreHubId) {
      errors.darkStoreHubId = "Please assign a Dark Store fulfillment hub.";
    }

    const sp = parseFloat(price);
    const mrp = parseFloat(originalPrice);

    if (isNaN(sp) || sp <= 0) {
      errors.price = "Selling price must be at least ₹1.";
    }
    if (isNaN(mrp) || mrp <= 0) {
      errors.originalPrice = "Original MRP must be at least ₹1.";
    }
    if (!isNaN(sp) && !isNaN(mrp) && mrp < sp) {
      errors.originalPrice = "MRP cannot be less than selling price.";
    }

    const stock = parseInt(stockQuantity, 10);
    if (isNaN(stock) || stock < 0) {
      errors.stockQuantity = "Stock quantity cannot be negative.";
    }

    if (selectedSizes.length === 0) {
      errors.sizes = "At least one available size must be selected.";
    }

    if (colors.length === 0) {
      errors.colors = "At least one shade / colorway must be selected.";
    } else if (colors.some((c) => !ADMIN_PATTERNS.HEX_COLOR.test((c.hex || "").trim()))) {
      errors.colors = "Each colorway must have a valid hex color (e.g. #112233).";
    } else if (colors.some((c) => c.stockQuantity !== undefined && (!Number.isFinite(Number(c.stockQuantity)) || Number(c.stockQuantity) < 0))) {
      errors.colors = "Colorway stock quantity cannot be negative.";
    }

    if (!image.trim()) {
      errors.image = "Primary product image is required.";
    } else if (!isValidHttpOrRelativeUrl(image)) {
      errors.image = "Primary product image must be a valid HTTP(S) URL or uploaded asset.";
    }
    if (!altText.trim()) {
      errors.altText = "Accessibility alt text is required.";
    } else if (altText.trim().length > 255) {
      errors.altText = "Alt text cannot exceed 255 characters.";
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!validateForm()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSubmitting(true);

    const specifications: Record<string, string> = {};
    if (fabric.trim()) specifications["Fabric Composition"] = fabric.trim();
    if (silhouette.trim()) specifications["Silhouette & Fit"] = silhouette.trim();
    if (neckline.trim()) specifications["Neckline"] = neckline.trim();
    if (sleeveLength.trim()) specifications["Sleeve Length"] = sleeveLength.trim();
    if (lining.trim()) specifications["Lining Material"] = lining.trim();
    if (transparency.trim()) specifications["Transparency"] = transparency.trim();
    if (ornamentation.trim()) specifications["Ornamentation"] = ornamentation.trim();
    if (occasion.trim()) specifications["Occasion"] = occasion.trim();
    if (careProtocol.trim()) specifications["Care Protocol"] = careProtocol.trim();
    if (fabricDensity.trim()) specifications["Fabric Density"] = fabricDensity.trim();

    const payload: CreateDarkStoreProductInput = {
      title: title.trim(),
      brand: brand.trim() || "Affordz Official Store",
      description: description.trim(),
      categoryId,
      darkStoreHubId,
      price: Math.round(parseFloat(price)),
      originalPrice: Math.round(parseFloat(originalPrice)),
      stockQuantity: parseInt(stockQuantity, 10),
      readyToShip,
      sizes: selectedSizes,
      fabric: fabric.trim() || undefined,
      origin: origin.trim() || undefined,
      image: image.trim(),
      altText: altText.trim(),
      galleryImages: galleryImages.length > 0 ? galleryImages : [image.trim()],
      fulfillmentType: "DARK_STORE",
      colors,
      specifications: Object.keys(specifications).length > 0 ? specifications : undefined,
      certification: certification.trim() || undefined,
    };

    try {
      const res = await api.products.create(payload);
      if (res?.success) {
        setSuccessMessage(res.message || "Dark Store product created successfully!");
        setTimeout(() => {
          router.push("/admin/products");
        }, 1500);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Failed to create Dark Store product. Please check input fields."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[1200px] mx-auto box-border min-w-0 px-4 sm:px-5 lg:px-6 pt-3.5 sm:pt-4 pb-12 space-y-5">
      {/* Breadcrumb & Navigation */}
      <nav className="flex items-center gap-2 text-xs text-[#6B6667]">
        <Link href="/admin/dashboard" className="hover:text-[#111111] transition-colors">
          Central Operations
        </Link>
        <span className="material-symbols-outlined text-[14px]">chevron_right</span>
        <Link href="/admin/products" className="hover:text-[#111111] transition-colors">
          Products
        </Link>
        <span className="material-symbols-outlined text-[14px]">chevron_right</span>
        <span className="text-[#111111] font-medium">Add Dark Store Product</span>
      </nav>

      {/* Header Banner */}
      <div className="bg-white rounded-[12px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#111111] tracking-tight">
              Add Dark Store Product
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] bg-[#FFF0E8] text-[#FF5A1F] text-xs font-semibold border border-[#FFD9CC]">
              <span className="material-symbols-outlined text-[14px]">bolt</span>
              Affordz Official Store • Dark Store Only
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B6667] mt-1 max-w-2xl">
            Create and publish rapid-fulfillment inventory owned by the platform. Orders route directly
            to designated micro-fulfillment pods for 18-minute delivery.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/admin/products"
            className="h-9 px-3.5 rounded-[8px] bg-white border border-[#E4E0DB] hover:bg-[#F7F7F5] text-[#111111] text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="h-9 px-4 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
          >
            {submitting ? (
              <>
                <span className="material-symbols-outlined text-[16px] animate-spin">
                  progress_activity
                </span>
                <span>Publishing...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>Publish Product</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Success Banner */}
      {successMessage && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] p-4 rounded-[10px] text-xs flex items-center gap-2.5 shadow-xs">
          <span className="material-symbols-outlined text-[20px] text-[#059669]">
            check_circle
          </span>
          <div className="flex-1 font-medium">{successMessage}</div>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-4 rounded-[10px] text-xs flex items-start gap-2.5 shadow-xs">
          <span className="material-symbols-outlined text-[20px] text-[#DC2626] shrink-0 mt-0.5">
            error
          </span>
          <div className="flex-1 space-y-1">
            <p className="font-semibold text-sm">Listing Submission Failed</p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column (8 cols): Core Identity, Pricing, Specs */}
          <div className="lg:col-span-8 space-y-5">
            {/* Section 1: Product Identity */}
            <div className="bg-white rounded-[10px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E4E0DB]">
                <span className="material-symbols-outlined text-[20px] text-[#FF5A1F]">
                  inventory_2
                </span>
                <h2 className="text-sm font-semibold text-[#111111]">Product Identity</h2>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Product Title <span className="text-[#DA1E28]">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (e.target.value.trim()) clearValidationError("title");
                    }}
                    placeholder="e.g. Pure Mulmul Silk Anarkali Kurta Set"
                    className={`w-full h-9 px-3 text-xs bg-[#F7F7F5] border ${
                      validationErrors.title ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                    } rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all`}
                  />
                  {validationErrors.title && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">{validationErrors.title}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#111111] mb-1">
                      Brand Name
                    </label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Affordz Official Store"
                      className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all"
                    />
                    <p className="text-[11px] text-[#6B6667] mt-0.5">
                      Defaults to Affordz Official Store
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111111] mb-1">
                      Fulfillment Channel
                    </label>
                    <div className="h-9 px-3 bg-[#F4F1EA] border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#111111] flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[#FF5A1F] font-semibold">
                        <span className="material-symbols-outlined text-[16px]">bolt</span>
                        DARK STORE EXPRESS
                      </span>
                      <span className="text-[11px] text-[#6B6667]">Locked (Admin Portal)</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Editorial Description <span className="text-[#DA1E28]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (e.target.value.trim()) clearValidationError("description");
                    }}
                    placeholder="Describe the fabric weave, embroidery details, neckline, silhouette, and styling recommendations..."
                    className={`w-full p-3 text-xs bg-[#F7F7F5] border ${
                      validationErrors.description ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                    } rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all`}
                  />
                  {validationErrors.description && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">
                      {validationErrors.description}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Pricing & Value */}
            <div className="bg-white rounded-[10px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-[#FF5A1F]">
                    payments
                  </span>
                  <h2 className="text-sm font-semibold text-[#111111]">Pricing (INR)</h2>
                </div>
                {discountInfo && (
                  <span className="px-2.5 py-0.5 rounded-[6px] bg-[#EBF5EE] text-[#198038] text-xs font-semibold border border-[#A7F3D0]">
                    {discountInfo.label} (Save ₹{discountInfo.savings.toLocaleString("en-IN")})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Selling Price (₹) <span className="text-[#DA1E28]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-semibold text-[#6B6667]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={price}
                      onChange={(e) => {
                        setPrice(e.target.value);
                        if (parseFloat(e.target.value) > 0) clearValidationError("price");
                      }}
                      placeholder="1299"
                      className={`w-full h-9 pl-7 pr-3 text-xs bg-[#F7F7F5] border ${
                        validationErrors.price ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                      } rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all font-semibold`}
                    />
                  </div>
                  {validationErrors.price && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">{validationErrors.price}</p>
                  )}
                  <p className="text-[11px] text-[#6B6667] mt-0.5">Final customer payable amount</p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Original Price / MRP (₹) <span className="text-[#DA1E28]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-semibold text-[#6B6667]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={originalPrice}
                      onChange={(e) => {
                        setOriginalPrice(e.target.value);
                        if (parseFloat(e.target.value) > 0) clearValidationError("originalPrice");
                      }}
                      placeholder="2499"
                      className={`w-full h-9 pl-7 pr-3 text-xs bg-[#F7F7F5] border ${
                        validationErrors.originalPrice ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                      } rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all font-semibold`}
                    />
                  </div>
                  {validationErrors.originalPrice && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">
                      {validationErrors.originalPrice}
                    </p>
                  )}
                  <p className="text-[11px] text-[#6B6667] mt-0.5">
                    Maximum Retail Price (for strikethrough)
                  </p>
                </div>
              </div>
            </div>

            {/* Section 3: Sizing & Specifications */}
            <div className="bg-white rounded-[10px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E4E0DB]">
                <span className="material-symbols-outlined text-[20px] text-[#FF5A1F]">
                  straighten
                </span>
                <h2 className="text-sm font-semibold text-[#111111]">Sizing & Fabric Attributes</h2>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#111111]">
                      Available Sizes <span className="text-[#DA1E28]">*</span>
                    </label>
                    <span className="text-[11px] text-[#6B6667]">
                      Sizes share total unit stock
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {AVAILABLE_SIZES.map((size) => {
                      const isSelected = selectedSizes.includes(size);
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => toggleSize(size)}
                          className={`h-8 px-3.5 rounded-[6px] text-xs font-medium transition-all ${
                            isSelected
                              ? "bg-[#FF5A1F] text-white border border-[#FF5A1F] shadow-xs"
                              : "bg-[#F7F7F5] text-[#111111] border border-[#E4E0DB] hover:bg-[#F4F1EA]"
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                  {validationErrors.sizes && (
                    <p className="text-[11px] text-[#DA1E28] mt-1">{validationErrors.sizes}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-[#111111] mb-1">
                      Fabric Weave
                    </label>
                    <input
                      type="text"
                      value={fabric}
                      onChange={(e) => setFabric(e.target.value)}
                      placeholder="e.g. Pure Mulmul Silk / Chiffon"
                      className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111111] mb-1">
                      Origin Atelier / Region
                    </label>
                    <input
                      type="text"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      placeholder="e.g. Jaipur, Rajasthan"
                      className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] focus:ring-1 focus:ring-[#FF5A1F] transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3B: Colours & Atelier Shade Variants */}
            <div className="bg-white rounded-[10px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-[#FF5A1F]">
                    palette
                  </span>
                  <h2 className="text-sm font-semibold text-[#111111]">
                    Colours &amp; Atelier Shades <span className="text-[#DA1E28]">*</span>
                  </h2>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-[4px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#6B6667]">
                  {colors.length} {colors.length === 1 ? "Colorway" : "Colorways"} Configured
                </span>
              </div>

              <div className="space-y-4">
                {/* Quick Luxury Presets */}
                <div>
                  <label className="block text-[11px] font-medium text-[#6B6667] mb-2 uppercase tracking-wider">
                    Quick Preset Luxury Hues (Click to toggle)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_COLORS.map((preset) => {
                      const isSelected = colors.some(
                        (c) => c.name.toLowerCase() === preset.name.toLowerCase()
                      );
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => handleTogglePresetColor(preset)}
                          className={`h-8 px-2.5 rounded-[8px] text-xs font-medium flex items-center gap-2 transition-all ${
                            isSelected
                              ? "bg-[#111111] text-white border border-[#111111] shadow-2xs"
                              : "bg-[#F7F7F5] text-[#111111] border border-[#E4E0DB] hover:bg-[#F4F1EA]"
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/50 shrink-0"
                            style={{ backgroundColor: preset.hex }}
                          />
                          <span>{preset.name}</span>
                          {isSelected && (
                            <span className="material-symbols-outlined text-[14px] text-[#A7F3D0]">
                              check
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Colorway Input */}
                <div className="p-3.5 bg-[#FAF8F5] rounded-[8px] border border-[#E4E0DB] space-y-2.5">
                  <label className="block text-xs font-medium text-[#111111]">
                    Add Custom Shade or Colorway
                  </label>
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <div className="flex-1 w-full relative">
                      <input
                        type="text"
                        value={customColorName}
                        onChange={(e) => setCustomColorName(e.target.value)}
                        placeholder="e.g. Kashmiri Saffron / Peacock Teal"
                        className="w-full h-9 px-3 text-xs bg-white border border-[#E4E0DB] rounded-[6px] text-[#111111] focus:outline-none focus:border-[#FF5A1F]"
                      />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <div className="flex items-center gap-1.5 h-9 px-2 bg-white border border-[#E4E0DB] rounded-[6px]">
                        <input
                          type="color"
                          value={customColorHex}
                          onChange={(e) => setCustomColorHex(e.target.value)}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={customColorHex}
                          onChange={(e) => setCustomColorHex(e.target.value)}
                          placeholder="#000000"
                          className="w-18 text-xs font-mono uppercase bg-transparent text-[#111111] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddCustomColor}
                        className="h-9 px-3.5 bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium rounded-[6px] transition-colors shrink-0 flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[16px]">add</span>
                        <span>Add Shade</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Multi-SKU Notice */}
                <div className="p-3.5 bg-[#FFF7ED] rounded-[8px] border border-[#FFEDD5] flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[20px] text-[#EA580C] shrink-0 mt-0.5">
                    auto_awesome
                  </span>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#9A3412]">
                      Multi-SKU Colorway Merchandising Architecture
                    </p>
                    <p className="text-[11px] text-[#C2410C] leading-relaxed">
                      Each color shade below generates an independent, dedicated product listing in the catalog with its own inventory, image assets, and unique product ID. Shoppers on the customer mobile app can seamlessly tap between color swatches to view that specific colorway.
                    </p>
                  </div>
                </div>

                {/* Active Colorways List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-[#111111]">
                      Configured Colorway Products ({colors.length})
                    </label>
                    <span className="text-[11px] text-[#6B6667]">
                      {colors.length} distinct {colors.length === 1 ? 'product' : 'products'} will be published
                    </span>
                  </div>

                  <div className="space-y-3">
                    {colors.map((c, idx) => (
                      <div
                        key={c.name}
                        className="p-3.5 rounded-[10px] bg-white border border-[#E4E0DB] shadow-xs space-y-3"
                      >
                        {/* Colorway Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-5 h-5 rounded-full border border-black/20 shrink-0 shadow-inner"
                              style={{ backgroundColor: c.hex }}
                            />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-[#111111]">{c.name}</span>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#6B6667]">
                                  {c.hex}
                                </span>
                              </div>
                              <p className="text-[10px] text-[#6B6667] mt-0.5">
                                SKU: {title ? `${title.slice(0, 18)} - ${c.name}` : `Catalog Item - ${c.name}`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#ECFDF5] text-[#065F46] text-[10px] font-medium border border-[#A7F3D0]">
                              <span className="material-symbols-outlined text-[12px]">check</span>
                              Separate Product
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveColor(c.name)}
                              disabled={colors.length <= 1}
                              className="w-7 h-7 flex items-center justify-center rounded-[6px] text-[#6B6667] hover:text-[#DA1E28] hover:bg-[#FEE2E2] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                              title="Remove colorway"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                            </button>
                          </div>
                        </div>

                        {/* Dedicated Photos & Assets for this Shade */}
                        <div className="space-y-3 pt-3 border-t border-[#F0ECE4]">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#111111] uppercase tracking-wider flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px] text-[#FF5A1F]">photo_library</span>
                              Dedicated Photos for {c.name}
                            </span>
                            <span className="text-[10px] text-[#6B6667]">
                              {(c.galleryImages?.length || 0) + (c.image ? 1 : 0)} photo{((c.galleryImages?.length || 0) + (c.image ? 1 : 0)) === 1 ? '' : 's'} configured
                            </span>
                          </div>

                          {colorUploadError[idx] && (
                            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-2 rounded-[6px] text-[11px] flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[14px] text-[#DA1E28]">error</span>
                              <span>{colorUploadError[idx]}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Primary Photo for this Shade */}
                            <div className="p-3 bg-[#FAF8F5] rounded-[8px] border border-[#E4E0DB] space-y-2">
                              <div className="flex items-center justify-between">
                                <label className="block text-[11px] font-semibold text-[#111111]">
                                  Main Lookbook Photo
                                </label>
                                <span className="text-[10px] text-[#6B6667]">Hero Shot</span>
                              </div>

                              <div className="flex items-start gap-3">
                                {c.image ? (
                                  <div className="relative w-20 h-24 rounded-[6px] overflow-hidden border border-[#E4E0DB] bg-white shrink-0 group shadow-2xs">
                                    <img
                                      src={c.image}
                                      alt={`${c.name} preview`}
                                      className="w-full h-full object-cover"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateColorField(idx, "image", "")}
                                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#111111]/80 text-white flex items-center justify-center hover:bg-[#DA1E28] transition-colors"
                                      title="Remove photo"
                                    >
                                      <span className="material-symbols-outlined text-[12px]">close</span>
                                    </button>
                                  </div>
                                ) : (
                                  <label className="w-20 h-24 rounded-[6px] border-2 border-dashed border-[#E4E0DB] hover:border-[#FF5A1F] bg-white hover:bg-[#FFF0E8]/40 transition-all flex flex-col items-center justify-center cursor-pointer shrink-0 text-[#6B6667] group">
                                    {uploadingColorPrimary[idx] ? (
                                      <div className="text-center p-1">
                                        <span className="material-symbols-outlined text-[20px] text-[#FF5A1F] animate-spin block">
                                          progress_activity
                                        </span>
                                        <span className="text-[9px] mt-0.5 block text-[#FF5A1F]">Uploading...</span>
                                      </div>
                                    ) : (
                                      <div className="text-center p-1">
                                        <span className="material-symbols-outlined text-[22px] text-[#6B6667] group-hover:text-[#FF5A1F] block transition-colors">
                                          add_photo_alternate
                                        </span>
                                        <span className="text-[9px] font-medium mt-0.5 block">Upload</span>
                                      </div>
                                    )}
                                    <input
                                      type="file"
                                      accept="image/jpeg,image/png,image/webp"
                                      onChange={(e) => handleColorPrimaryUpload(idx, e)}
                                      disabled={uploadingColorPrimary[idx]}
                                      className="hidden"
                                    />
                                  </label>
                                )}

                                <div className="flex-1 space-y-1.5">
                                  <label className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[6px] bg-white border border-[#E4E0DB] hover:bg-[#F4F1EA] text-[#111111] text-[11px] font-medium cursor-pointer transition-colors shadow-2xs">
                                    <span className="material-symbols-outlined text-[14px] text-[#FF5A1F]">upload</span>
                                    <span>{c.image ? "Change Photo" : "Upload File"}</span>
                                    <input
                                      type="file"
                                      accept="image/jpeg,image/png,image/webp"
                                      onChange={(e) => handleColorPrimaryUpload(idx, e)}
                                      disabled={uploadingColorPrimary[idx]}
                                      className="hidden"
                                    />
                                  </label>
                                  <input
                                    type="url"
                                    value={c.image || ""}
                                    onChange={(e) => handleUpdateColorField(idx, "image", e.target.value)}
                                    placeholder={image || "Or paste photo URL..."}
                                    className="w-full h-7 px-2 text-[11px] bg-white border border-[#E4E0DB] rounded-[6px] text-[#111111] focus:outline-none focus:border-[#FF5A1F]"
                                  />
                                  <p className="text-[10px] text-[#8A8580]">
                                    Falls back to primary product photo if empty.
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Additional Angle Photos for this Shade */}
                            <div className="p-3 bg-[#FAF8F5] rounded-[8px] border border-[#E4E0DB] space-y-2">
                              <div className="flex items-center justify-between">
                                <label className="block text-[11px] font-semibold text-[#111111]">
                                  Additional Angles &amp; Details
                                </label>
                                <span className="text-[10px] text-[#6B6667]">Lookbook Carousel</span>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 min-h-[96px]">
                                {(c.galleryImages || []).map((imgUrl, gIdx) => (
                                  <div
                                    key={gIdx}
                                    className="relative w-16 h-20 rounded-[6px] overflow-hidden border border-[#E4E0DB] bg-white shrink-0 group shadow-2xs"
                                  >
                                    <img
                                      src={imgUrl}
                                      alt={`${c.name} angle ${gIdx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveColorGalleryImage(idx, gIdx)}
                                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#111111]/80 text-white flex items-center justify-center hover:bg-[#DA1E28] transition-colors"
                                      title="Remove angle"
                                    >
                                      <span className="material-symbols-outlined text-[10px]">close</span>
                                    </button>
                                  </div>
                                ))}

                                <label className="h-20 px-3 rounded-[6px] border border-dashed border-[#E4E0DB] hover:border-[#FF5A1F] bg-white hover:bg-[#FFF0E8]/40 transition-all flex flex-col items-center justify-center cursor-pointer shrink-0 text-[#6B6667] group">
                                  {uploadingColorGallery[idx] ? (
                                    <div className="text-center">
                                      <span className="material-symbols-outlined text-[18px] text-[#FF5A1F] animate-spin block">
                                        progress_activity
                                      </span>
                                      <span className="text-[9px] mt-0.5 block text-[#FF5A1F]">Uploading...</span>
                                    </div>
                                  ) : (
                                    <div className="text-center">
                                      <span className="material-symbols-outlined text-[20px] text-[#6B6667] group-hover:text-[#FF5A1F] block transition-colors">
                                        add_to_photos
                                      </span>
                                      <span className="text-[9px] font-medium mt-0.5 block">+ Add Angles</span>
                                    </div>
                                  )}
                                  <input
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => handleColorGalleryUpload(idx, e)}
                                    disabled={uploadingColorGallery[idx]}
                                    className="hidden"
                                  />
                                </label>
                              </div>
                              <p className="text-[10px] text-[#8A8580]">
                                Upload weave details, fall &amp; pleats, or model angles specific to {c.name}.
                              </p>
                            </div>
                          </div>

                          {/* Inventory / Stock for this Shade */}
                          <div className="pt-1 flex items-center gap-3">
                            <label className="text-[11px] font-medium text-[#6B6667] shrink-0">
                              Stock Units for {c.name}:
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={c.stockQuantity ?? ""}
                              onChange={(e) =>
                                handleUpdateColorField(
                                  idx,
                                  "stockQuantity",
                                  e.target.value ? parseInt(e.target.value, 10) : undefined
                                )
                              }
                              placeholder={stockQuantity || "10"}
                              className="w-36 h-7 px-2.5 text-xs bg-[#FAF8F5] border border-[#E4E0DB] rounded-[6px] text-[#111111] focus:outline-none focus:border-[#FF5A1F]"
                            />
                            <span className="text-[10px] text-[#8A8580]">
                              (Defaults to {stockQuantity || "10"} units if left blank)
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {validationErrors.colors && (
                    <p className="text-[11px] text-[#DA1E28] mt-1.5">{validationErrors.colors}</p>
                  )}
                  <p className="text-[11px] text-[#6B6667] mt-1.5">
                    Shoppers on the customer app can tap these shade swatches to switch to that exact colorway product.
                  </p>
                </div>
              </div>
            </div>

            {/* Section 3C: Detailed Garment Specifications & Matrix */}
            <div className="bg-white rounded-[10px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-[#FF5A1F]">
                    layers
                  </span>
                  <h2 className="text-sm font-semibold text-[#111111]">
                    Garment Specifications Matrix &amp; Trust
                  </h2>
                </div>
                <span className="text-[11px] text-[#6B6667]">Populates customer app 10-point specs</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Silhouette &amp; Fit
                  </label>
                  <input
                    type="text"
                    value={silhouette}
                    onChange={(e) => setSilhouette(e.target.value)}
                    placeholder="e.g. Straight Couture Regular Fit"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Neckline
                  </label>
                  <input
                    type="text"
                    value={neckline}
                    onChange={(e) => setNeckline(e.target.value)}
                    placeholder="e.g. Mandarin Collar with V-Placket"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Sleeve Length
                  </label>
                  <input
                    type="text"
                    value={sleeveLength}
                    onChange={(e) => setSleeveLength(e.target.value)}
                    placeholder="e.g. Three-Quarter Churidar Sleeves"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Lining Material
                  </label>
                  <input
                    type="text"
                    value={lining}
                    onChange={(e) => setLining(e.target.value)}
                    placeholder="e.g. Pure Mulmul Cotton (Breathable)"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Transparency
                  </label>
                  <input
                    type="text"
                    value={transparency}
                    onChange={(e) => setTransparency(e.target.value)}
                    placeholder="e.g. Opaque (Fully Pre-Lined)"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Ornamentation / Embroidery
                  </label>
                  <input
                    type="text"
                    value={ornamentation}
                    onChange={(e) => setOrnamentation(e.target.value)}
                    placeholder="e.g. Hand Zari Work & Zardozi Placket"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Occasion
                  </label>
                  <input
                    type="text"
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    placeholder="e.g. Festive, Sangeet & Intimate Weddings"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Care Protocol
                  </label>
                  <input
                    type="text"
                    value={careProtocol}
                    onChange={(e) => setCareProtocol(e.target.value)}
                    placeholder="e.g. Dry Clean Recommended"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Authenticity Certification
                  </label>
                  <CustomSelect
                    fullWidth
                    value={certification}
                    onChange={setCertification}
                    ariaLabel="Authenticity Certification"
                    options={[
                      { value: "", label: "None / Unspecified (Optional)" },
                      { value: "Silk Mark Certified", label: "Silk Mark Certified" },
                      { value: "Handloom Mark Certified", label: "Handloom Mark Certified" },
                      { value: "Craftmark India Certified", label: "Craftmark India Certified" },
                      { value: "Pure Khadi Certified", label: "Pure Khadi Certified" },
                      { value: "Artisan Heritage Stamp", label: "Artisan Heritage Stamp" },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111] mb-1">
                    Fabric Density &amp; Weight
                  </label>
                  <input
                    type="text"
                    value={fabricDensity}
                    onChange={(e) => setFabricDensity(e.target.value)}
                    placeholder="e.g. 90 GSM Featherweight"
                    className="w-full h-9 px-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Imagery via Supabase Storage */}
            <div className="bg-white rounded-[10px] p-5 sm:p-6 border border-[#E4E0DB] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-[#FF5A1F]">
                    photo_library
                  </span>
                  <h2 className="text-sm font-semibold text-[#111111]">
                    Product Imagery (Supabase Storage)
                  </h2>
                </div>
                <span className="text-[11px] text-[#6B6667]">Max 5MB • JPEG, PNG, WebP</span>
              </div>

              {uploadError && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-2.5 rounded-[8px] text-xs">
                  {uploadError}
                </div>
              )}

              {/* Primary Image Upload */}
              <div className="space-y-3">
                <label className="block text-xs font-medium text-[#111111]">
                  Primary Product Asset <span className="text-[#DA1E28]">*</span>
                </label>

                <div className="flex flex-col sm:flex-row items-start gap-4">
                  {image ? (
                    <div className="relative w-28 h-36 rounded-[8px] overflow-hidden border border-[#E4E0DB] bg-[#F7F7F5] shrink-0 group">
                      <img
                        src={image}
                        alt={altText || "Uploaded preview"}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setImage("")}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#111111]/80 text-white flex items-center justify-center hover:bg-[#DA1E28] transition-colors"
                        title="Remove image"
                      >
                        <span className="material-symbols-outlined text-[14px]">close</span>
                      </button>
                    </div>
                  ) : (
                    <label className="w-28 h-36 rounded-[8px] border-2 border-dashed border-[#E4E0DB] hover:border-[#FF5A1F] bg-[#F7F7F5] hover:bg-[#FFF0E8]/20 transition-all flex flex-col items-center justify-center cursor-pointer shrink-0 text-[#6B6667]">
                      {uploadingPrimary ? (
                        <div className="text-center p-2">
                          <span className="material-symbols-outlined text-[24px] text-[#FF5A1F] animate-spin block">
                            progress_activity
                          </span>
                          <span className="text-[10px] mt-1 block">Uploading...</span>
                        </div>
                      ) : (
                        <div className="text-center p-2">
                          <span className="material-symbols-outlined text-[24px] text-[#6B6667] group-hover:text-[#FF5A1F] block">
                            add_photo_alternate
                          </span>
                          <span className="text-[10px] font-medium mt-1 block">Upload Main</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePrimaryUpload}
                        disabled={uploadingPrimary}
                        className="hidden"
                      />
                    </label>
                  )}

                  <div className="flex-1 w-full space-y-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#111111] mb-1">
                        Primary Asset URL / CDN Path <span className="text-[#DA1E28]">*</span>
                      </label>
                      <input
                        type="url"
                        value={image}
                        onChange={(e) => {
                          setImage(e.target.value);
                          if (e.target.value.trim()) clearValidationError("image");
                        }}
                        placeholder="https://...supabase.co/storage/v1/object/public/product-images/..."
                        className={`w-full h-8 px-3 text-xs bg-[#F7F7F5] border ${
                          validationErrors.image ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                        } rounded-[6px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] font-mono`}
                      />
                      {validationErrors.image && (
                        <p className="text-[11px] text-[#DA1E28] mt-0.5">
                          {validationErrors.image}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#111111] mb-1">
                        Alt Text (Accessibility) <span className="text-[#DA1E28]">*</span>
                      </label>
                      <input
                        type="text"
                        value={altText}
                        onChange={(e) => {
                          setAltText(e.target.value);
                          if (e.target.value.trim()) clearValidationError("altText");
                        }}
                        placeholder="Descriptive text for visually impaired shoppers"
                        className={`w-full h-8 px-3 text-xs bg-[#F7F7F5] border ${
                          validationErrors.altText ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                        } rounded-[6px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]`}
                      />
                      {validationErrors.altText && (
                        <p className="text-[11px] text-[#DA1E28] mt-0.5">
                          {validationErrors.altText}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Gallery Images */}
              <div className="pt-3 border-t border-[#E4E0DB] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#111111]">
                    Additional Angles & Gallery Photos
                  </label>
                  <label className="inline-flex items-center gap-1 text-xs font-medium text-[#FF5A1F] hover:text-[#D94B17] cursor-pointer">
                    <span className="material-symbols-outlined text-[16px]">add_photo_alternate</span>
                    <span>Upload More</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleGalleryUpload}
                      disabled={uploadingGallery}
                      className="hidden"
                    />
                  </label>
                </div>

                {uploadingGallery && (
                  <div className="p-3 bg-[#F4F1EA] rounded-[8px] text-xs text-[#6B6667] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px] animate-spin text-[#FF5A1F]">
                      progress_activity
                    </span>
                    <span>Uploading gallery assets to Supabase Storage...</span>
                  </div>
                )}

                {galleryImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
                    {galleryImages.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative h-24 rounded-[6px] overflow-hidden border border-[#E4E0DB] bg-[#F7F7F5] group"
                      >
                        <img
                          src={url}
                          alt={`Gallery angle ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeGalleryImage(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#111111]/80 text-white flex items-center justify-center hover:bg-[#DA1E28] transition-colors"
                          title="Remove angle"
                        >
                          <span className="material-symbols-outlined text-[12px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column (4 cols): Category, Dark Store Pod, Stock & Guarantees */}
          <div className="lg:col-span-4 space-y-5">
            {/* Category Hierarchy */}
            <div className="bg-white rounded-[10px] p-5 border border-[#E4E0DB] shadow-xs space-y-3.5">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E4E0DB]">
                <span className="material-symbols-outlined text-[18px] text-[#FF5A1F]">
                  category
                </span>
                <h3 className="text-xs font-semibold text-[#111111] uppercase tracking-wider">
                  Category Hierarchy
                </h3>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Catalog Category <span className="text-[#DA1E28]">*</span>
                </label>
                {loadingMeta ? (
                  <div className="h-9 bg-[#F7F7F5] animate-pulse rounded-[8px]" />
                ) : (
                  <CascadingCategorySelector
                    categories={categories}
                    value={categoryId}
                    allowIntermediateSelection={false}
                    onChange={(val) => {
                      setCategoryId(val);
                      if (val) clearValidationError("categoryId");
                    }}
                    error={Boolean(validationErrors.categoryId)}
                  />
                )}
                {validationErrors.categoryId && (
                  <p className="text-[11px] text-[#DA1E28] mt-1">{validationErrors.categoryId}</p>
                )}
                <p className="text-[11px] text-[#6B6667] mt-1">
                  Category determines customer navigation and search filtering.
                </p>
              </div>
            </div>

            {/* Dark Store Hub Selection */}
            <div className="bg-white rounded-[10px] p-5 border border-[#E4E0DB] shadow-xs space-y-3.5">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E4E0DB]">
                <span className="material-symbols-outlined text-[18px] text-[#FF5A1F]">hub</span>
                <h3 className="text-xs font-semibold text-[#111111] uppercase tracking-wider">
                  Micro-Fulfillment Pod
                </h3>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Assigned Dark Store Hub <span className="text-[#DA1E28]">*</span>
                </label>
                {loadingMeta ? (
                  <div className="h-9 bg-[#F7F7F5] animate-pulse rounded-[8px]" />
                ) : (
                  <CustomSelect
                    fullWidth
                    value={darkStoreHubId}
                    onChange={(val) => {
                      setDarkStoreHubId(val);
                      if (val) clearValidationError("darkStoreHubId");
                    }}
                    error={Boolean(validationErrors.darkStoreHubId)}
                    ariaLabel="Assigned Dark Store Hub"
                    placeholder="Select hub..."
                    options={hubs.map((hub) => ({
                      value: hub.id,
                      label: `${hub.name} (${hub.locality || hub.city || "Bangalore"})`,
                    }))}
                  />
                )}
                {validationErrors.darkStoreHubId && (
                  <p className="text-[11px] text-[#DA1E28] mt-1">
                    {validationErrors.darkStoreHubId}
                  </p>
                )}
              </div>

              <div className="bg-[#FFF0E8] p-3 rounded-[8px] border border-[#FFD9CC] text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[#FF5A1F]">
                  <span className="material-symbols-outlined text-[16px]">schedule</span>
                  <span>18-Min Hyperlocal SLA</span>
                </div>
                <p className="text-[11px] text-[#6B6667]">
                  Stock assigned to this pod is staged for instantaneous rider pick and delivery.
                </p>
              </div>
            </div>

            {/* Inventory & Stock */}
            <div className="bg-white rounded-[10px] p-5 border border-[#E4E0DB] shadow-xs space-y-3.5">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E4E0DB]">
                <span className="material-symbols-outlined text-[18px] text-[#FF5A1F]">
                  inventory
                </span>
                <h3 className="text-xs font-semibold text-[#111111] uppercase tracking-wider">
                  Hub Inventory Stock
                </h3>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111] mb-1">
                  Total Units at Assigned Hub <span className="text-[#DA1E28]">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={stockQuantity}
                  onChange={(e) => {
                    setStockQuantity(e.target.value);
                    if (parseInt(e.target.value, 10) >= 0) clearValidationError("stockQuantity");
                  }}
                  placeholder="25"
                  className={`w-full h-9 px-3 text-xs bg-[#F7F7F5] border ${
                    validationErrors.stockQuantity ? "border-[#DA1E28]" : "border-[#E4E0DB]"
                  } rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F] font-semibold`}
                />
                {validationErrors.stockQuantity && (
                  <p className="text-[11px] text-[#DA1E28] mt-1">
                    {validationErrors.stockQuantity}
                  </p>
                )}
                <p className="text-[11px] text-[#6B6667] mt-1">
                  Catalog tracks single inventory pool per Dark Store listing.
                </p>
              </div>

              <div className="pt-2 border-t border-[#E4E0DB]">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-medium text-[#111111]">Ready to Ship Immediately</span>
                  <input
                    type="checkbox"
                    checked={readyToShip}
                    onChange={(e) => setReadyToShip(e.target.checked)}
                    className="w-4 h-4 accent-[#FF5A1F] rounded cursor-pointer"
                  />
                </label>
                <p className="text-[11px] text-[#6B6667] mt-0.5">
                  Allows instant order placement without cross-dock delays.
                </p>
              </div>
            </div>

            {/* Fulfillment Guarantee Card */}
            <div className="bg-[#F7F7F5] rounded-[10px] p-4 border border-[#E4E0DB] space-y-2.5">
              <h4 className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-[#198038]">verified</span>
                Dark Store Invariants Enforced
              </h4>
              <ul className="text-[11px] text-[#6B6667] space-y-1.5">
                <li className="flex items-start gap-1.5">
                  <span className="text-[#198038] font-bold">✓</span>
                  <span>
                    <strong>Try & Buy:</strong> Automatically enabled for Dark Store apparel.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-[#198038] font-bold">✓</span>
                  <span>
                    <strong>Platform Isolation:</strong> Bound to reserved Affordz Official Store
                    record.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-[#198038] font-bold">✓</span>
                  <span>
                    <strong>Audit Trail:</strong> Admin SKU creation logged with immutable actor ID.
                  </span>
                </li>
              </ul>
            </div>

            {/* Bottom Submit Action Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <span className="material-symbols-outlined text-[16px] animate-spin">
                    progress_activity
                  </span>
                  <span>Publishing Product...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>Publish Dark Store Product</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
