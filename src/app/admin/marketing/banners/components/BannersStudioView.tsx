"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Plus, RefreshCw, Layers, SlidersHorizontal } from "lucide-react";
import { api } from "@/lib/api";
import { BannerCard } from "./BannerCard";
import { BannerModal } from "./BannerModal";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import type { BannerTargetApp, HomeBanner } from "@/types/marketing";

interface BannersStudioViewProps {
  targetApp: BannerTargetApp;
}

export function BannersStudioView({ targetApp }: BannersStudioViewProps) {
  const isDriver = targetApp === "DRIVER";

  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [activePlacement, setActivePlacement] = useState<string>("ALL");
  const [activeAudience, setActiveAudience] = useState<string>("ALL");
  const [activeStatus, setActiveStatus] = useState<string>("ALL");

  // Rejection modal state
  const [rejectTarget, setRejectTarget] = useState<HomeBanner | null>(null);
  const [rejectionComment, setRejectionComment] = useState("");
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<HomeBanner | null>(null);

  // Customer Placement Settings
  const [showPlacementSettings, setShowPlacementSettings] = useState(false);
  const [placementSettings, setPlacementSettings] = useState<
    Record<string, { label: string; customerVisible: boolean; vendorAllowed: boolean }>
  >({
    HERO_CAROUSEL: { label: "Home Hero Carousel", customerVisible: true, vendorAllowed: true },
    EDITORIAL_STRIP: { label: "Editorial Strip", customerVisible: true, vendorAllowed: true },
    MODERN_REDEFINED: { label: "Modern Redefined", customerVisible: true, vendorAllowed: false },
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useBodyScrollLock(Boolean(rejectTarget));

  const fetchBanners = useCallback(async () => {
    try {
      setError(null);
      const data = await api.marketing.getBanners({ targetApp });
      setBanners(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || "Failed to load marketing banners.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [targetApp]);

  useEffect(() => {
    fetchBanners();
    if (!isDriver && typeof api.marketing.getBannerPlacementSettings === "function") {
      api.marketing
        .getBannerPlacementSettings()
        .then((cfg) => {
          if (cfg && typeof cfg === "object") {
            setPlacementSettings(cfg);
          }
        })
        .catch(() => {});
    }
  }, [fetchBanners, isDriver]);

  const handleTogglePlacementSetting = async (
    placementKey: string,
    field: "customerVisible" | "vendorAllowed"
  ) => {
    const current = placementSettings[placementKey];
    if (!current) return;
    const nextCfg = {
      ...placementSettings,
      [placementKey]: {
        ...current,
        [field]: !current[field],
      },
    };
    setPlacementSettings(nextCfg);
    try {
      setSavingSettings(true);
      await api.marketing.updateBannerPlacementSettings({
        [placementKey]: { [field]: !current[field] },
      });
    } catch (err: any) {
      setPlacementSettings(placementSettings);
      alert(`Failed to update placement setting: ${err?.message || "Unknown error"}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchBanners();
  };

  const handleToggleActive = async (banner: HomeBanner) => {
    try {
      const nextActive = !banner.isActive;
      await api.marketing.updateBanner(banner.id, { isActive: nextActive });
      setBanners((prev) =>
        prev.map((b) => (b.id === banner.id ? { ...b, isActive: nextActive } : b))
      );
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  const handleDelete = async (banner: HomeBanner) => {
    if (!confirm(`Are you sure you want to delete banner "${banner.title1}"?`)) return;
    try {
      await api.marketing.deleteBanner(banner.id);
      setBanners((prev) => prev.filter((b) => b.id !== banner.id));
    } catch (err: any) {
      alert(`Failed to delete banner: ${err.message}`);
    }
  };

  const handleApprove = async (banner: HomeBanner) => {
    try {
      setReviewingId(banner.id);
      const updated = await api.marketing.approveBanner(banner.id);
      setBanners((prev) => prev.map((b) => (b.id === banner.id ? { ...b, ...updated } : b)));
    } catch (err: any) {
      alert(`Failed to approve banner: ${err.message}`);
    } finally {
      setReviewingId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectionComment.trim()) {
      alert("Please enter a rejection comment for the vendor.");
      return;
    }
    try {
      setReviewingId(rejectTarget.id);
      const updated = await api.marketing.rejectBanner(rejectTarget.id, rejectionComment.trim());
      setBanners((prev) => prev.map((b) => (b.id === rejectTarget.id ? { ...b, ...updated } : b)));
      setRejectTarget(null);
      setRejectionComment("");
    } catch (err: any) {
      alert(`Failed to reject banner: ${err.message}`);
    } finally {
      setReviewingId(null);
    }
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= banners.length) return;

    const copy = [...banners];
    const item = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = item;

    const reordered = copy.map((b, i) => ({
      ...b,
      displayOrder: i + 1,
    }));
    setBanners(reordered);

    try {
      await api.marketing.reorderBanners(
        reordered.map((b) => ({ id: b.id, displayOrder: b.displayOrder, isActive: b.isActive }))
      );
    } catch (err: any) {
      alert(`Failed to save new order: ${err.message}`);
      fetchBanners();
    }
  };

  const filteredBanners = useMemo(() => {
    return banners.filter((b) => {
      const matchPlacement =
        activePlacement === "ALL" || b.placement === activePlacement;
      const matchAudience =
        activeAudience === "ALL" || b.targetGender === activeAudience || b.targetGender === "All";
      const bannerStatus = b.status || "APPROVED";
      const matchStatus = activeStatus === "ALL" || bannerStatus === activeStatus;
      return matchPlacement && matchAudience && matchStatus;
    });
  }, [banners, activePlacement, activeAudience, activeStatus]);

  const activeCount = banners.filter((b) => b.isActive).length;
  const heroCount = banners.filter((b) => b.placement === "HERO_CAROUSEL").length;
  const pendingCount = banners.filter((b) => (b.status || "APPROVED") === "PENDING").length;

  const audienceOptions = isDriver
    ? ["ALL", "FULL_TIME", "PART_TIME", "EV"]
    : ["ALL", "Women", "Men", "Kids"];

  const placementOptions = isDriver
    ? [
        { id: "ALL", label: "All Placements" },
        { id: "HERO_CAROUSEL", label: "Driver Home Carousel" },
        { id: "EDITORIAL_STRIP", label: "Incentive Strip" },
        { id: "PROMO_POPUP", label: "Shift / Bonus Alert" },
      ]
    : [
        { id: "ALL", label: "All Placements" },
        { id: "HERO_CAROUSEL", label: "Hero Carousel" },
        { id: "EDITORIAL_STRIP", label: "Editorial Strip" },
        { id: "MODERN_REDEFINED", label: "Modern Redefined" },
      ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="material-symbols-outlined text-[#E05A47]">
              {isDriver ? "campaign" : "view_carousel"}
            </span>
            <h1 className="text-xl font-bold text-[#2C2B29]">
              {isDriver ? "Driver Banners Studio" : "Marketing Banners Studio"}
            </h1>
            <span className="px-2 py-0.5 rounded-[6px] text-[11px] font-semibold bg-[#F4F1EA] text-[#6E6B65] border border-[#E4E0DB]">
              {isDriver ? "Driver Application" : "Customer Application"}
            </span>
          </div>
          <p className="text-xs text-[#6E6B65] mt-1">
            {isDriver
              ? "Manage real-time driver app incentive carousels, shift promotions, and fleet announcements."
              : "Manage real-time customer app hero carousels, campaign banners, and product deep-links."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-lg border border-[#E4E0DB] bg-white p-0.5 text-xs font-medium">
            <Link
              href="/admin/marketing/banners"
              className={`px-3 py-1.5 rounded-md transition-colors ${
                !isDriver ? "bg-[#2C2B29] text-white" : "text-[#6E6B65] hover:text-[#2C2B29]"
              }`}
            >
              Customer App
            </Link>
            <Link
              href="/admin/marketing/driver-banners"
              className={`px-3 py-1.5 rounded-md transition-colors ${
                isDriver ? "bg-[#2C2B29] text-white" : "text-[#6E6B65] hover:text-[#2C2B29]"
              }`}
            >
              Driver App
            </Link>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 rounded-lg border border-[#D5D0C7] bg-white px-3 py-2 text-xs font-medium text-[#6E6B65] hover:bg-[#F4F1EA] transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingBanner(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#E05A47] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#D04C39] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{isDriver ? "New Driver Banner" : "New Banner"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Operational Metrics Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E4E0DB] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6B65]">Total Banners</p>
          <p className="text-2xl font-bold text-[#2C2B29] mt-1">{banners.length}</p>
        </div>
        <div className="rounded-xl border border-[#E4E0DB] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6B65]">Active Campaigns</p>
          <p className="text-2xl font-bold text-[#2E7D32] mt-1">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-[#E4E0DB] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6B65]">
            {isDriver ? "Home Carousel Slots" : "Hero Carousel Slots"}
          </p>
          <p className="text-2xl font-bold text-[#1E40AF] mt-1">{heroCount}</p>
        </div>
        <div className="rounded-xl border border-[#E4E0DB] bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6B65]">Pending Review</p>
          <p className="text-2xl font-bold text-[#B45309] mt-1">{pendingCount}</p>
        </div>
      </div>

      {/* Customer App Placement Visibility & Vendor Eligibility Settings */}
      {!isDriver && (
        <div className="rounded-xl border border-[#E4E0DB] bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#E05A47]" />
              <div>
                <h3 className="text-xs font-semibold text-[#2C2B29]">
                  Customer Banner Placement Settings
                </h3>
                <p className="text-[11px] text-[#6E6B65]">
                  Control which banner slots render in the Customer App and which slots accept Vendor submissions.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPlacementSettings((prev) => !prev)}
              className="text-xs font-semibold text-[#E05A47] hover:underline"
            >
              {showPlacementSettings ? "Hide Settings" : "Configure Slots"}
            </button>
          </div>

          {showPlacementSettings && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#E4E0DB]">
              {Object.entries(placementSettings).map(([key, cfg]) => (
                <div
                  key={key}
                  className="rounded-lg border border-[#E4E0DB] bg-[#FAF9F6] p-3 space-y-2"
                >
                  <div className="text-xs font-semibold text-[#2C2B29]">{cfg.label || key}</div>
                  <label className="flex items-center justify-between text-[11px] text-[#6E6B65] cursor-pointer">
                    <span>Show in Customer App</span>
                    <input
                      type="checkbox"
                      checked={cfg.customerVisible}
                      disabled={savingSettings}
                      onChange={() => handleTogglePlacementSetting(key, "customerVisible")}
                      className="accent-[#E05A47]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-[11px] text-[#6E6B65] cursor-pointer">
                    <span>Allow Vendor Banners</span>
                    <input
                      type="checkbox"
                      checked={cfg.vendorAllowed}
                      disabled={savingSettings}
                      onChange={() => handleTogglePlacementSetting(key, "vendorAllowed")}
                      className="accent-[#E05A47]"
                    />
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Approval Status Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "ALL", label: "All Statuses" },
          { id: "PENDING", label: `Pending Review${pendingCount > 0 ? ` (${pendingCount})` : ""}` },
          { id: "APPROVED", label: "Approved" },
          { id: "REJECTED", label: "Rejected" },
        ].map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setActiveStatus(st.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeStatus === st.id
                ? "bg-[#E05A47] text-white shadow-sm"
                : "bg-white text-[#6E6B65] border border-[#E4E0DB] hover:bg-[#F4F1EA]"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E0DB] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {placementOptions.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActivePlacement(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activePlacement === tab.id
                  ? "bg-[#2C2B29] text-white shadow-sm"
                  : "bg-white text-[#6E6B65] hover:bg-[#F4F1EA] border border-[#E4E0DB]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#6E6B65] font-medium">
            {isDriver ? "Fleet:" : "Audience:"}
          </span>
          {audienceOptions.map((aud) => (
            <button
              key={aud}
              onClick={() => setActiveAudience(aud)}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                activeAudience === aud
                  ? "bg-[#E05A47] text-white"
                  : "bg-white text-[#6E6B65] border border-[#E4E0DB] hover:bg-[#F4F1EA]"
              }`}
            >
              {aud}
            </button>
          ))}
        </div>
      </div>

      {/* Banners List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-[#E4E0DB] bg-white">
          <RefreshCw className="h-6 w-6 animate-spin text-[#E05A47]" />
        </div>
      ) : filteredBanners.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#D5D0C7] bg-[#FAF8F5] p-6 text-center">
          <Layers className="h-10 w-10 text-[#A09C94] mb-2" />
          <h3 className="text-sm font-semibold text-[#2C2B29]">
            {isDriver ? "No Driver Banners Found" : "No Banners Found"}
          </h3>
          <p className="text-xs text-[#6E6B65] mt-1 max-w-sm">
            {isDriver
              ? "Create your first Driver App banner for incentives, shifts, or fleet updates."
              : "There are no banners matching the selected placement or audience filter."}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingBanner(null);
              setIsModalOpen(true);
            }}
            className="mt-4 rounded-lg bg-[#E05A47] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#D04C39]"
          >
            {isDriver ? "Create First Driver Banner" : "Create First Banner"}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBanners.map((banner, index) => (
            <BannerCard
              key={banner.id}
              banner={banner}
              onEdit={() => {
                setEditingBanner(banner);
                setIsModalOpen(true);
              }}
              onDelete={() => handleDelete(banner)}
              onToggleActive={() => handleToggleActive(banner)}
              onApprove={() => handleApprove(banner)}
              onReject={() => {
                setRejectTarget(banner);
                setRejectionComment("");
              }}
              onMoveUp={() => handleMove(index, "up")}
              onMoveDown={() => handleMove(index, "down")}
              isFirst={index === 0}
              isLast={index === filteredBanners.length - 1}
            />
          ))}
        </div>
      )}

      {/* Rejection Comment Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl border border-[#E4E0DB] bg-white p-5 shadow-xl space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-[#2C2B29]">Reject Vendor Banner</h3>
              <p className="text-xs text-[#6E6B65] mt-1">
                Provide a clear reason so {rejectTarget.vendor?.storeName || "the vendor"} can revise &ldquo;{rejectTarget.title1}&rdquo;.
              </p>
            </div>
            <textarea
              rows={3}
              required
              value={rejectionComment}
              onChange={(e) => setRejectionComment(e.target.value)}
              placeholder="e.g. Please upload a higher-resolution 16:9 image without overlaid watermarks."
              className="w-full rounded-lg border border-[#D5D0C7] p-2.5 text-xs text-[#2C2B29] focus:border-[#E05A47] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectionComment("");
                }}
                className="rounded-lg border border-[#D5D0C7] px-3 py-1.5 text-xs font-medium text-[#6E6B65]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewingId === rejectTarget.id}
                className="rounded-lg bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
              >
                {reviewingId === rejectTarget.id ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <BannerModal
          banner={editingBanner}
          targetApp={targetApp}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingBanner(null);
          }}
          onSaved={fetchBanners}
        />
      )}
    </div>
  );
}
