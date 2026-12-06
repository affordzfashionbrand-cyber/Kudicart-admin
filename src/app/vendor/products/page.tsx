"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Package,
  Search,
  Plus,
  X,
  CheckCircle2,
  ChevronDown,
  Upload,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import { EmptyState } from "@/components/ui/EmptyState";
import { adminApi, api } from "@/lib/api";
import { ADMIN_LIMITS, isValidHttpOrRelativeUrl } from "@/lib/validation";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface VendorProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  listingStatus: "ACTIVE" | "DRAFT" | "ARCHIVED";
  sizes: string[];
}

export default function VendorProductsPage() {
  const [products, setProducts] = useState<VendorProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Add Product form state
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newOriginalPrice, setNewOriginalPrice] = useState("");
  const [newStock, setNewStock] = useState("10");
  const [newSizes, setNewSizes] = useState<string[]>(["S", "M", "L"]);
  const [newDescription, setNewDescription] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useBodyScrollLock(isAddOpen);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await adminApi.vendorPortal.getProducts();
      const rows = Array.isArray(res?.products) ? res.products : [];
      setProducts(
        rows.map((p: any) => {
          const stockQty = Number(p.stockQuantity ?? p.stock ?? 0);
          const computedStockStatus: VendorProduct["stockStatus"] =
            p.stockStatus ||
            (stockQty <= 0 ? "OUT_OF_STOCK" : stockQty <= 5 ? "LOW_STOCK" : "IN_STOCK");
          return {
            id: p.id,
            name: p.title || p.name || "Untitled Product",
            sku: p.sku || p.id.slice(0, 8).toUpperCase(),
            category: p.categoryName || p.category?.name || p.category || "Uncategorized",
            price: Number(p.price ?? p.sellingPrice ?? 0),
            stock: stockQty,
            stockStatus: computedStockStatus,
            listingStatus: p.listingStatus === "ACTIVE" ? "ACTIVE" : "ARCHIVED",
            sizes: Array.isArray(p.sizes)
              ? p.sizes
              : p.specifications?.find((s: any) => s.label === "Size")?.value?.split(",") || [],
          };
        })
      );
    } catch (error) {
      console.error("Failed to fetch products:", error);
      handleActionNotice("Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    api.categories
      .list({ limit: 100 })
      .then((res: any) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setCategories(list.map((c: any) => ({ id: c.id, name: c.name })));
      })
      .catch(() => {});
  }, []);

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please select a valid image file (JPEG, PNG, or WebP).");
      return;
    }
    try {
      setUploadingImage(true);
      setFormError(null);
      const res = await adminApi.vendorPortal.uploadMedia(file);
      if (res?.url) {
        setNewImageUrl(res.url);
      }
    } catch (err: any) {
      setFormError(err?.message || "Image upload failed.");
    } finally {
      setUploadingImage(false);
    }
  };

  const toggleSizeOption = (size: string) => {
    setNewSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newTitle.trim()) {
      setFormError("Product title is required.");
      return;
    }
    if (newTitle.trim().length > ADMIN_LIMITS.TITLE_MAX) {
      setFormError(`Product title cannot exceed ${ADMIN_LIMITS.TITLE_MAX} characters.`);
      return;
    }
    if (newDescription.trim().length > ADMIN_LIMITS.DESCRIPTION_MAX) {
      setFormError(`Description cannot exceed ${ADMIN_LIMITS.DESCRIPTION_MAX} characters.`);
      return;
    }
    if (!newCategoryId) {
      setFormError("Please select a product category.");
      return;
    }
    const priceNum = Number(newPrice);
    const origPriceNum = newOriginalPrice.trim() ? Number(newOriginalPrice) : priceNum;
    const stockNum = Number(newStock);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError("Selling price must be greater than 0.");
      return;
    }
    if (newOriginalPrice.trim() && (!Number.isFinite(origPriceNum) || origPriceNum < priceNum)) {
      setFormError("Original MRP must be greater than or equal to the selling price.");
      return;
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      setFormError("Stock quantity must be a non-negative whole number.");
      return;
    }
    if (newImageUrl.trim() && !isValidHttpOrRelativeUrl(newImageUrl)) {
      setFormError("Product image must be a valid HTTP(S) URL or uploaded asset.");
      return;
    }

    try {
      setCreatingProduct(true);
      await adminApi.vendorPortal.createProduct({
        title: newTitle.trim(),
        categoryId: newCategoryId,
        brand: newBrand.trim() || undefined,
        price: priceNum,
        originalPrice: origPriceNum >= priceNum ? origPriceNum : priceNum,
        stockQuantity: stockNum,
        sizes: newSizes.length > 0 ? newSizes : ["Free Size"],
        description: newDescription.trim(),
        image: newImageUrl.trim() || undefined,
      });
      setNewTitle("");
      setNewCategoryId("");
      setNewBrand("");
      setNewPrice("");
      setNewOriginalPrice("");
      setNewStock("10");
      setNewSizes(["S", "M", "L"]);
      setNewDescription("");
      setNewImageUrl("");
      setIsAddOpen(false);
      handleActionNotice("Product added to your boutique store.");
      await fetchProducts();
    } catch (err: any) {
      setFormError(err?.message || "Failed to create product.");
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleToggleListingStatus = async (product: VendorProduct) => {
    const nextStatus = product.listingStatus === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
    try {
      await adminApi.vendorPortal.updateProductStatus(product.id, nextStatus);
      handleActionNotice(`Product marked as ${nextStatus.toLowerCase()}.`);
      await fetchProducts();
    } catch (err: any) {
      handleActionNotice(err?.message || "Failed to update listing status.");
    }
  };

  const handleUpdateStock = async (id: string, currentStock: number) => {
    const newStock = prompt("Enter new stock quantity:", String(currentStock));
    if (newStock === null) return;
    
    const stockNumber = Number(newStock);
    if (!Number.isInteger(stockNumber) || stockNumber < 0) {
      handleActionNotice("Invalid stock quantity. Must be a non-negative whole number.");
      return;
    }

    try {
      await adminApi.vendorPortal.updateProductStock(id, stockNumber);
      handleActionNotice("Stock updated successfully.");
      await fetchProducts();
    } catch (error) {
      console.error("Failed to update stock:", error);
      handleActionNotice("Failed to update stock.");
    }
  };

  const categoryOptions = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesSku = p.sku.toLowerCase().includes(q);
        if (!matchesName && !matchesSku) return false;
      }

      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }

      if (stockFilter !== "ALL" && p.stockStatus !== stockFilter) {
        return false;
      }

      return true;
    });
  }, [products, searchTerm, categoryFilter, stockFilter]);

  const clearFilters = () => {
    setSearchTerm("");
    setCategoryFilter("ALL");
    setStockFilter("ALL");
  };

  const handleActionNotice = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 4000);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
              Boutique Catalog &amp; Stock
            </h1>
            <span className="px-2.5 py-0.5 rounded-[6px] text-xs font-medium bg-[#FFF0E8] text-[#D94B17] border border-[#FF5A1F]/20">
              {products.length} Items Listed
            </span>
          </div>
          <p className="text-xs text-[#6B6667] mt-1">
            Manage your boutique collections, variants, pricing, and live inventory levels.
          </p>
        </div>

        <button
          onClick={() => setIsAddOpen(true)}
          className="h-9 px-4 bg-[#FF5A1F] hover:bg-[#D94B17] text-white rounded-[8px] text-xs font-medium flex items-center gap-1.5 shadow-2xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5 text-white" />
          <span>Add Product</span>
        </button>
      </div>

      {toastMessage && (
        <div className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] rounded-[8px] flex items-center justify-between text-xs text-[#20885A]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#20885A]" />
            <span>{toastMessage}</span>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-[#20885A] hover:text-[#111111]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <section className="bg-white border border-[#E4E0DB] rounded-[10px] p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6667]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search product or SKU..."
              className="w-full h-[36px] pl-9 pr-3 text-xs bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] focus:outline-none focus:border-[#FF5A1F] focus:bg-white text-[#111111] placeholder:text-[#6B6667]"
            />
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-[36px] pl-3 pr-8 text-xs bg-white border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:outline-none focus:border-[#FF5A1F] appearance-none cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B6667] pointer-events-none" />
          </div>

          {/* Stock Status Filter */}
          <div className="relative">
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="h-[36px] pl-3 pr-8 text-xs bg-white border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:outline-none focus:border-[#FF5A1F] appearance-none cursor-pointer"
            >
              <option value="ALL">All Stock Levels</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B6667] pointer-events-none" />
          </div>
        </div>

        {/* Clear Filters */}
        <button
          onClick={clearFilters}
          className="h-[36px] px-3 text-xs text-[#6B6667] hover:text-[#111111] hover:bg-[#F7F7F5] rounded-[8px] flex items-center gap-1.5 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear Filters</span>
        </button>
      </section>

      {/* Catalog Table */}
      <div className="bg-white rounded-[10px] border border-[#E4E0DB] shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E4E0DB] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-[#111111]">
              Garments &amp; Inventory
            </h2>
            <span className="px-2 py-0.5 rounded-[4px] text-[11px] font-mono bg-[#F4F1EA] text-[#6B6667]">
              {loading ? "..." : `${filteredProducts.length} of ${products.length} shown`}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-xs font-medium text-[#6B6667]">
                <th className="px-4">Product Name &amp; SKU</th>
                <th className="px-4">Category</th>
                <th className="px-4">Available Sizes</th>
                <th className="px-4 text-right">Retail Price</th>
                <th className="px-4 text-center">Stock Units</th>
                <th className="px-4 text-center">Stock Status</th>
                <th className="px-4 text-center">Listing</th>
                <th className="px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E0DB] text-xs text-[#111111]">
              {loading ? (
                 <tr><td colSpan={8} className="py-8 text-center">Loading...</td></tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center">
                    <EmptyState
                      title="No products found"
                      description="Try adjusting your keyword search or active category filters."
                      actionLabel="Clear Filters"
                      onAction={clearFilters}
                    />
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    className="h-11 sm:h-12 hover:bg-[#F7F7F5]/50 transition-colors"
                  >
                    <td className="px-4 whitespace-nowrap">
                      <div className="font-medium text-[#111111]">
                        {product.name}
                      </div>
                      <div className="font-mono text-[11px] text-[#6B6667]">
                        {product.sku}
                      </div>
                    </td>
                    <td className="px-4 text-xs text-[#6B6667] whitespace-nowrap">
                      {product.category}
                    </td>
                    <td className="px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {product.sizes.map((s) => (
                          <span
                            key={s}
                            className="px-1.5 py-0.2 rounded-[4px] text-[10px] bg-[#F4F1EA] border border-[#E4E0DB] text-[#111111]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatINR(product.price)}
                    </td>
                    <td className="px-4 text-center font-mono font-medium whitespace-nowrap">
                      {product.stock}
                    </td>
                    <td className="px-4 text-center whitespace-nowrap">
                      {product.stockStatus === "IN_STOCK" && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#ECFDF5] text-[#20885A] border border-[#A7F3D0]">
                          In Stock
                        </span>
                      )}
                      {product.stockStatus === "LOW_STOCK" && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                          Low Stock
                        </span>
                      )}
                      {product.stockStatus === "OUT_OF_STOCK" && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#FEF2F2] text-[#DA1E28] border border-[#FCA5A5]">
                          Out of Stock
                        </span>
                      )}
                    </td>
                    <td className="px-4 text-center whitespace-nowrap">
                      {product.listingStatus === "ACTIVE" ? (
                        <span className="text-xs font-medium text-[#20885A]">Active</span>
                      ) : (
                        <span className="text-xs text-[#6B6667]">Archived</span>
                      )}
                    </td>
                    <td className="px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleUpdateStock(product.id, product.stock)}
                          className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] hover:bg-[#F7F7F5] text-xs font-medium text-[#111111] transition-colors"
                        >
                          Adjust Stock
                        </button>
                        <button
                          onClick={() => handleToggleListingStatus(product)}
                          className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] hover:bg-[#F7F7F5] text-xs font-medium text-[#6B6667] transition-colors"
                        >
                          {product.listingStatus === "ACTIVE" ? "Archive" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateProduct}
            className="bg-white rounded-[12px] max-w-lg w-full p-6 space-y-4 border border-[#E4E0DB] shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#FF5A1F]" />
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  Add Boutique Product
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-[#6B6667] hover:text-[#111111]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-[#111111] mb-1">
                  Product Title <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Handloom Chanderi Silk Kurta Set"
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">
                  Category <span className="text-[#B91C1C]">*</span>
                </label>
                <select
                  required
                  value={newCategoryId}
                  onChange={(e) => setNewCategoryId(e.target.value)}
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">
                  Brand / Label
                </label>
                <input
                  type="text"
                  value={newBrand}
                  onChange={(e) => setNewBrand(e.target.value)}
                  placeholder="Defaults to your store name"
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">
                  Selling Price (INR) <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="e.g. 2499"
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">
                  Original MRP (INR)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={newOriginalPrice}
                  onChange={(e) => setNewOriginalPrice(e.target.value)}
                  placeholder="e.g. 3299"
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">
                  Stock Quantity <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  className="w-full h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">
                  Available Sizes
                </label>
                <div className="flex flex-wrap gap-1">
                  {["XS", "S", "M", "L", "XL", "XXL", "Free Size"].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleSizeOption(sz)}
                      className={`px-2 py-1 rounded-[6px] text-[11px] font-medium border transition-colors ${
                        newSizes.includes(sz)
                          ? "bg-[#111111] text-white border-[#111111]"
                          : "bg-[#F7F7F5] text-[#6B6667] border-[#E4E0DB] hover:bg-[#F4F1EA]"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-[#111111] mb-1">
                  Product Image (Upload or URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="https://... or upload image"
                    className="flex-1 h-9 px-3 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                  />
                  <label className="h-9 px-3 rounded-[8px] border border-[#E4E0DB] bg-[#F7F7F5] hover:bg-[#F4F1EA] text-xs font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? "Uploading..." : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProductImageUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-[#111111] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Fabric, fit, care instructions..."
                  className="w-full p-2.5 bg-[#F7F7F5] border border-[#E4E0DB] rounded-[8px] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E0DB]">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                disabled={creatingProduct}
                className="px-4 py-2 border border-[#E4E0DB] text-[#6B6667] rounded-[8px] text-xs font-medium hover:bg-[#F7F7F5] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingProduct || uploadingImage}
                className="px-4 py-2 bg-[#FF5A1F] text-white rounded-[8px] text-xs font-medium hover:bg-[#D94B17] transition-colors disabled:opacity-50"
              >
                {creatingProduct ? "Adding Product..." : "Add Product to Store"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
