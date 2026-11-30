"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Download,
  RefreshCw,
  Users,
  Radio,
  FileCheck,
  CheckCircle2,
  FilterX,
  Phone,
  Bike,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  MoreVertical,
  History,
  ShieldCheck,
} from "lucide-react";
import { DeliveryPartner } from "@/types/drivers";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/SearchInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { api } from "@/lib/api";

export default function AdminDeliveryPartnersPage() {
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState<string>("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [kycFilter, setKycFilter] = useState<string>("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<string>("ALL");
  const [workPreferenceFilter, setWorkPreferenceFilter] = useState<string>("ALL");
  const [vehicleFilter, setVehicleFilter] = useState<string>("ALL");

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  // Suspend / Reactivate modal state
  const [statusTarget, setStatusTarget] = useState<DeliveryPartner | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Actions Dropdown Menu state
  const [openMenu, setOpenMenu] = useState<{
    partnerId: string;
    top: number;
    left: number;
  } | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  const handleToggleMenu = (partnerId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (openMenu?.partnerId === partnerId) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 84;
    let top = rect.bottom + 4;
    if (top + menuHeight > window.innerHeight) {
      top = rect.top - menuHeight - 4;
    }
    let left = rect.right - menuWidth;
    if (left < 10) left = 10;

    setOpenMenu({ partnerId, top, left });
  };

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
      }
    };
    const handleScroll = () => {
      setOpenMenu(null);
    };
    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [openMenu]);

  const loadData = useCallback(() => {
    setLoading(true);
    setApiError(null);
    api.deliveryPartners.list({
      limit: 100,
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      ...(kycFilter !== "ALL" ? { status: kycFilter } : {}),
      ...(vehicleFilter !== "ALL" ? { vehicleType: vehicleFilter } : {}),
    })
      .then((res) => {
        setPartners(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error ? err.message : "Unable to load delivery partners from the backend.";
        setPartners([]);
        setApiError(message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [debouncedSearch, kycFilter, vehicleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered partner list
  const filteredPartners = useMemo(() => {
    return partners.filter((p) => {
      // Search query matches name, driverCode, phone, vehicleReg
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesName = p.fullName.toLowerCase().includes(query);
        const matchesCode = p.driverCode.toLowerCase().includes(query);
        const matchesPhone = p.phone.toLowerCase().includes(query);
        const matchesReg = p.vehicleRegistration.toLowerCase().includes(query);
        if (!matchesName && !matchesCode && !matchesPhone && !matchesReg) {
          return false;
        }
      }

      // KYC filter
      if (kycFilter !== "ALL" && p.kycStatus !== kycFilter) {
        return false;
      }

      // Availability filter
      if (availabilityFilter === "ONLINE" && !p.isOnline) return false;
      if (availabilityFilter === "OFFLINE" && p.isOnline) return false;

      // Work preference filter
      if (workPreferenceFilter !== "ALL" && p.workPreference !== workPreferenceFilter) {
        return false;
      }

      // Vehicle filter
      if (vehicleFilter !== "ALL") {
        if (!p.vehicleType) return false;
        const vType = p.vehicleType.toLowerCase();
        if (vehicleFilter === "BIKE" && !vType.includes("bike")) return false;
        if (vehicleFilter === "SCOOTY" && !vType.includes("scooty") && !vType.includes("scooter")) return false;
        if (vehicleFilter === "EV" && !vType.includes("ev") && !vType.includes("electric")) return false;
      }

      return true;
    });
  }, [partners, searchTerm, kycFilter, availabilityFilter, workPreferenceFilter, vehicleFilter]);

  // Derived operational metrics
  const totalCount = partners.length;
  const onlineCount = partners.filter((p) => p.isOnline).length;
  const pendingCount = partners.filter((p) => p.kycStatus === "PENDING").length;
  const approvedCount = partners.filter((p) => p.kycStatus === "APPROVED").length;
  const rejectedCount = partners.filter((p) => p.kycStatus === "REJECTED").length;

  // Pagination calculation
  const totalPages = Math.ceil(filteredPartners.length / pageSize) || 1;
  const paginatedPartners = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPartners.slice(start, start + pageSize);
  }, [filteredPartners, currentPage, pageSize]);

  const clearFilters = () => {
    setSearchTerm("");
    setKycFilter("ALL");
    setAvailabilityFilter("ALL");
    setWorkPreferenceFilter("ALL");
    setVehicleFilter("ALL");
    setCurrentPage(1);
  };

  const handleConfirmAccountStatus = async () => {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    const isCurrentlySuspended = statusTarget.accountStatus === "SUSPENDED";
    const nextStatus: "ACTIVE" | "SUSPENDED" = isCurrentlySuspended ? "ACTIVE" : "SUSPENDED";
    try {
      await api.deliveryPartners.updateAccountStatus(statusTarget.id, {
        status: nextStatus,
        reason: nextStatus === "SUSPENDED" ? suspendReason.trim() || "Suspended by Admin" : "Reactivated by Admin",
      });
      setPartners((prev) =>
        prev.map((p) =>
          p.id === statusTarget.id
            ? {
                ...p,
                accountStatus: nextStatus,
                isOnline: nextStatus === "SUSPENDED" ? false : p.isOnline,
              }
            : p
        )
      );
      setToastMsg(
        `Delivery partner ${statusTarget.fullName} ${nextStatus === "SUSPENDED" ? "suspended" : "reactivated"}.`
      );
      setTimeout(() => setToastMsg(null), 4000);
      setStatusTarget(null);
      setSuspendReason("");
    } catch (err: any) {
      setToastMsg(err?.message || "Failed to update delivery partner status.");
      setTimeout(() => setToastMsg(null), 4000);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1440px] mx-auto">
      {/* ================= PAGE HEADER ================= */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
              Delivery Partners
            </h1>
            <span className="px-2 py-0.5 rounded-[4px] text-xs font-medium bg-[#FFFBEB] text-[#C9822E] border border-[#FDE68A]">
              {totalCount} Total Partners ({pendingCount} Pending Review)
            </span>
          </div>
          <p className="text-[13px] text-[#6B6667] mt-1">
            Manage fleet partners, review KYC submissions, and monitor delivery availability.
          </p>
        </div>

        {/* Action cluster */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              const headers = "ID,Code,Name,Phone,Preference,Vehicle,Registration,Online,Deliveries,KYC\n";
              const rows = partners
                .map((p) => `"${p.id}","${p.driverCode}","${p.fullName}","${p.phone}","${p.workPreference}","${p.vehicleModel}","${p.vehicleRegistration}",${p.isOnline},${p.completedDeliveries},"${p.kycStatus}"`)
                .join("\n");
              const blob = new Blob([headers + rows], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `affordz_fleet_export_${new Date().toISOString().split("T")[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            disabled={partners.length === 0}
            className="h-9 px-3.5 rounded-[8px] border border-[#E4E0DB] bg-white text-[#111111] text-xs font-medium hover:bg-[#F7F7F5] transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            title="Export filtered fleet data to CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#6B6667]" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="h-9 px-3.5 rounded-[8px] border border-[#E4E0DB] bg-white text-[#111111] text-xs font-medium hover:bg-[#F7F7F5] transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            title="Refresh fleet list"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#FF5A1F]" : "text-[#6B6667]"}`} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {apiError && (
        <div className="bg-[#FEF2F2] border border-[#ffdad6] text-[#DA1E28] rounded-[10px] px-4 py-3 text-xs flex items-center justify-between gap-3">
          <span>{apiError}</span>
          <button
            onClick={loadData}
            className="px-2.5 py-1 rounded-[6px] bg-white border border-[#ffdad6] font-medium hover:bg-[#fff5f5] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ================= OPERATIONAL KPI SUMMARY CARDS ================= */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Partners */}
        <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#6B6667]">Total Partners</span>
            <Users className="w-4 h-4 text-[#6B6667]" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-[#111111] font-mono">{totalCount}</div>
            <span className="text-xs text-[#6B6667]">Registered</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E4E0DB] flex items-center justify-between text-xs text-[#6B6667]">
            <span>Fleet status</span>
            <span className="font-medium text-[#111111]">Active directory</span>
          </div>
        </div>

        {/* KPI 2: Online Fleet */}
        <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#6B6667]">Online Fleet</span>
            <Radio className="w-4 h-4 text-[#20885A]" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-[#111111] font-mono">{onlineCount}</div>
            <span className="text-[11px] text-[#20885A] font-medium bg-[#ECFDF5] px-1.5 py-0.5 rounded-[4px]">
              Available on duty
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E4E0DB] flex items-center justify-between text-xs text-[#6B6667]">
            <span>Availability rate</span>
            <span className="font-medium text-[#111111]">{Math.round((onlineCount / (totalCount || 1)) * 100)}% active</span>
          </div>
        </div>

        {/* KPI 3: Pending KYC Review */}
        <div className="bg-white border border-[#FDE68A] rounded-[10px] p-4 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#6B6667]">Pending KYC Review</span>
            <ShieldAlert className="w-4 h-4 text-[#C9822E]" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-[#C9822E] font-mono">{pendingCount}</div>
            <span className="text-[11px] text-[#C9822E] font-medium bg-[#FFFBEB] px-1.5 py-0.5 rounded-[4px] border border-[#FEF08A]">
              Needs Action
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E4E0DB] flex items-center justify-between text-xs text-[#6B6667]">
            <span>Queue</span>
            <span className="font-medium text-[#C9822E]">Awaiting review</span>
          </div>
        </div>

        {/* KPI 4: Approved Fleet */}
        <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#6B6667]">Approved Fleet</span>
            <FileCheck className="w-4 h-4 text-[#20885A]" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-semibold text-[#111111] font-mono">{approvedCount}</div>
            <span className="text-[11px] text-[#20885A] font-medium bg-[#ECFDF5] px-1.5 py-0.5 rounded-[4px]">
              {Math.round((approvedCount / (totalCount || 1)) * 100)}% verified
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E4E0DB] flex items-center justify-between text-xs text-[#6B6667]">
            <span>Rejected applications</span>
            <span className="font-medium text-[#111111]">{rejectedCount}</span>
          </div>
        </div>
      </section>

      {/* ================= SEARCH & FILTER TOOLBAR ================= */}
      <section className="bg-white border border-[#E4E0DB] rounded-[10px] p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        {/* Search Input */}
        <SearchInput
          value={searchTerm}
          onChange={(val) => {
            setSearchTerm(val);
            setCurrentPage(1);
          }}
          placeholder="Search partner by name, code, phone, or reg plate..."
          className="flex-1 min-w-[260px] max-w-sm"
        />

        {/* Filter Dropdowns */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* KYC Status */}
          <CustomSelect
            value={kycFilter}
            onChange={(val) => {
              setKycFilter(val);
              setCurrentPage(1);
            }}
            ariaLabel="Filter delivery partners by KYC status"
            options={[
              { value: "ALL", label: "All KYC Statuses" },
              { value: "PENDING", label: `Pending Review (${pendingCount})` },
              { value: "APPROVED", label: `Approved (${approvedCount})` },
              { value: "REJECTED", label: `Rejected (${rejectedCount})` },
            ]}
          />

          {/* Availability Status */}
          <CustomSelect
            value={availabilityFilter}
            onChange={(val) => {
              setAvailabilityFilter(val);
              setCurrentPage(1);
            }}
            ariaLabel="Filter delivery partners by availability"
            options={[
              { value: "ALL", label: "All Availability" },
              { value: "ONLINE", label: `Online (${onlineCount})` },
              { value: "OFFLINE", label: `Offline (${totalCount - onlineCount})` },
            ]}
          />

          {/* Work Preference */}
          <CustomSelect
            value={workPreferenceFilter}
            onChange={(val) => {
              setWorkPreferenceFilter(val);
              setCurrentPage(1);
            }}
            ariaLabel="Filter delivery partners by work preference"
            options={[
              { value: "ALL", label: "All Work Preferences" },
              { value: "FULL_TIME", label: "Full-time" },
              { value: "PART_TIME", label: "Part-time" },
            ]}
          />

          {/* Vehicle Type */}
          <CustomSelect
            value={vehicleFilter}
            onChange={(val) => {
              setVehicleFilter(val);
              setCurrentPage(1);
            }}
            ariaLabel="Filter delivery partners by vehicle type"
            options={[
              { value: "ALL", label: "All Vehicles" },
              { value: "BIKE", label: "Bike" },
              { value: "SCOOTY", label: "Scooty" },
              { value: "EV", label: "EV / Electric" },
            ]}
          />

          {/* Clear Filters */}
          {(searchTerm || kycFilter !== "ALL" || availabilityFilter !== "ALL" || workPreferenceFilter !== "ALL" || vehicleFilter !== "ALL") && (
            <button
              onClick={clearFilters}
              className="h-9 px-2 text-xs font-medium text-[#6B6667] hover:text-[#FF5A1F] transition-colors flex items-center gap-1"
            >
              <FilterX className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </section>

      {/* ================= DATA TABLE CONTAINER ================= */}
      <section className="bg-white border border-[#E4E0DB] rounded-[10px] overflow-hidden shadow-xs">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            {/* Table Head */}
            <thead>
              <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-xs font-medium text-[#6B6667]">
                <th className="py-2.5 px-4 font-medium">Partner</th>
                <th className="py-2.5 px-3 font-medium">Phone</th>
                <th className="py-2.5 px-3 font-medium">Preference</th>
                <th className="py-2.5 px-3 font-medium">Vehicle</th>
                <th className="py-2.5 px-3 font-medium">Registration</th>
                <th className="py-2.5 px-3 font-medium">Availability</th>
                <th className="py-2.5 px-3 font-medium text-right">Deliveries</th>
                <th className="py-2.5 px-3 font-medium text-center">KYC Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-[#E4E0DB] text-xs text-[#111111]">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={`skel-${idx}`} className="h-12">
                    <td className="py-2 px-4">
                      <div className="flex items-center gap-2.5">
                        <Skeleton className="w-7 h-7 rounded-full" />
                        <div className="space-y-1">
                          <Skeleton className="w-24 h-3 rounded" />
                          <Skeleton className="w-16 h-2.5 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <Skeleton className="w-24 h-3.5 rounded" />
                    </td>
                    <td className="py-2 px-3">
                      <Skeleton className="w-16 h-4 rounded" />
                    </td>
                    <td className="py-2 px-3">
                      <Skeleton className="w-28 h-3.5 rounded" />
                    </td>
                    <td className="py-2 px-3">
                      <Skeleton className="w-20 h-4 rounded" />
                    </td>
                    <td className="py-2 px-3">
                      <Skeleton className="w-16 h-4 rounded" />
                    </td>
                    <td className="py-2 px-3 text-right">
                      <Skeleton className="w-12 h-3.5 ml-auto rounded" />
                    </td>
                    <td className="py-2 px-3 text-center">
                      <Skeleton className="w-20 h-5 mx-auto rounded-full" />
                    </td>
                    <td className="py-2 px-4 text-right">
                      <Skeleton className="w-18 h-7 ml-auto rounded-[8px]" />
                    </td>
                  </tr>
                ))
              ) : paginatedPartners.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12">
                    <EmptyState
                      title="No delivery partners match criteria"
                      description="Try modifying search keywords or clearing active filters."
                      actionLabel="Clear Filters"
                      onAction={clearFilters}
                      icon="person_search"
                    />
                  </td>
                </tr>
              ) : (
                paginatedPartners.map((partner) => {
                  const isPending = partner.kycStatus === "PENDING";

                  return (
                    <tr
                      key={partner.id}
                      className="h-11 sm:h-12 hover:bg-[#F7F7F5]/50 transition-colors border-b border-[#E4E0DB]"
                    >
                      {/* Partner Identity */}
                      <td className="py-2 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#F4F1EA] text-[#111111] flex items-center justify-center font-medium text-xs shrink-0">
                            {getInitials(partner.fullName)}
                          </div>
                          <div className="flex flex-col">
                            <Link
                              href={`/admin/delivery-partners/${partner.id}`}
                              className="font-medium text-[#111111] hover:text-[#FF5A1F] transition-colors leading-tight"
                            >
                              {partner.fullName}
                            </Link>
                            <span className="font-mono text-[11px] text-[#6B6667] leading-tight">
                              {partner.driverCode}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Phone */}
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1 font-mono text-xs text-[#111111]">
                          <span>{partner.phone}</span>
                        </div>
                      </td>

                      {/* Work Preference */}
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#F4F1EA] text-[#6B6667]">
                          {partner.workPreference === "FULL_TIME" ? "Full-time" : "Part-time"}
                        </span>
                      </td>

                      {/* Vehicle */}
                      <td className="py-2 px-3">
                        {partner.vehicleType ? (
                          <div className="flex items-center gap-1.5 text-xs">
                            <Bike className="w-3.5 h-3.5 text-[#6B6667] shrink-0" />
                            <div className="flex flex-col">
                              <span className="font-medium text-xs leading-tight text-[#111111]">
                                {partner.vehicleType}
                              </span>
                              {partner.vehicleModel && (
                                <span className="text-[10px] text-[#6B6667] leading-tight">
                                  {partner.vehicleModel}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#6B6667] italic text-xs">
                            Not specified
                          </span>
                        )}
                      </td>

                      {/* Registration Plate */}
                      <td className="py-2 px-3">
                        {partner.vehicleRegistration ? (
                          <span className="font-mono text-xs text-[#111111] font-medium bg-[#F7F7F5] px-1.5 py-0.5 rounded-[4px] border border-[#E4E0DB]">
                            {partner.vehicleRegistration}
                          </span>
                        ) : (
                          <span className="text-[#6B6667] italic text-xs">
                            Not registered
                          </span>
                        )}
                      </td>

                      {/* Online Status */}
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {partner.accountStatus === "SUSPENDED" ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#FEF2F2] text-[#DA1E28] border border-[#FECACA]">
                              Suspended
                            </span>
                          ) : (
                            <StatusBadge
                              status={partner.isOnline ? "ONLINE" : "OFFLINE"}
                              variant="driver"
                            />
                          )}
                        </div>
                      </td>

                      {/* Completed Deliveries */}
                      <td className="py-2 px-3 text-right">
                        <span className="font-mono text-xs text-[#6B6667]">
                          {partner.completedDeliveries}
                        </span>
                      </td>

                      {/* KYC Status */}
                      <td className="py-2 px-3 text-center">
                        <StatusBadge status={partner.kycStatus} variant="kyc" />
                      </td>

                      {/* Actions */}
                      <td className="py-2 px-4 text-right">
                        <button
                          type="button"
                          aria-label={`Actions for ${partner.fullName}`}
                          aria-haspopup="true"
                          aria-expanded={openMenu?.partnerId === partner.id}
                          onClick={(e) => handleToggleMenu(partner.id, e)}
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-[8px] border transition-colors focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] ${
                            openMenu?.partnerId === partner.id
                              ? "border-[#FF5A1F] bg-[#FF5A1F]/10 text-[#FF5A1F]"
                              : "border-[#E4E0DB] bg-white text-[#6B6667] hover:text-[#111111] hover:bg-[#F7F7F5]"
                          }`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ================= TABLE FOOTER & PAGINATION ================= */}
        {!loading && filteredPartners.length > 0 && (
          <div className="p-3 border-t border-[#E4E0DB] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B6667] bg-[#F4F1EA]">
            <div>
              Showing{" "}
              <strong className="text-[#111111]">
                {Math.min(filteredPartners.length, (currentPage - 1) * pageSize + 1)}
              </strong>{" "}
              to{" "}
              <strong className="text-[#111111]">
                {Math.min(filteredPartners.length, currentPage * pageSize)}
              </strong>{" "}
              of <strong className="text-[#111111]">{filteredPartners.length}</strong> partners
            </div>

            <div className="flex items-center gap-1.5">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-8 px-2.5 border border-[#E4E0DB] rounded-[8px] bg-white hover:bg-[#F7F7F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium flex items-center gap-1 text-[#111111]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              <div className="px-2 text-xs font-medium text-[#111111]">
                Page {currentPage} of {totalPages}
              </div>

              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-2.5 border border-[#E4E0DB] rounded-[8px] bg-white hover:bg-[#F7F7F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium flex items-center gap-1 text-[#111111]"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Floating Three-Dot Action Dropdown Menu */}
      {openMenu && (
        <div
          ref={menuRef}
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-44 rounded-lg bg-white border border-[#E4E0DB] shadow-lg py-1 text-xs text-[#111111] animate-in fade-in zoom-in-95 duration-100"
          role="menu"
          aria-orientation="vertical"
        >
          <Link
            href={`/admin/delivery-partners/${openMenu.partnerId}/delivery-history`}
            onClick={() => setOpenMenu(null)}
            className="group flex items-center gap-2.5 px-3 py-2 text-[#111111] hover:bg-[#F7F7F5] hover:text-[#FF5A1F] transition-colors font-medium"
            role="menuitem"
          >
            <History className="w-4 h-4 text-[#6B6667] group-hover:text-[#FF5A1F] transition-colors" />
            <span>Delivery History</span>
          </Link>
          <Link
            href={`/admin/delivery-partners/${openMenu.partnerId}`}
            onClick={() => setOpenMenu(null)}
            className="group flex items-center gap-2.5 px-3 py-2 text-[#111111] hover:bg-[#F7F7F5] hover:text-[#FF5A1F] transition-colors font-medium"
            role="menuitem"
          >
            <ShieldCheck className="w-4 h-4 text-[#6B6667] group-hover:text-[#FF5A1F] transition-colors" />
            <span>KYC Details</span>
          </Link>
          {(() => {
            const target = partners.find((p) => p.id === openMenu.partnerId);
            if (!target) return null;
            const isSuspended = target.accountStatus === "SUSPENDED";
            return (
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  setStatusTarget(target);
                  setSuspendReason("");
                }}
                className={`w-full text-left group flex items-center gap-2.5 px-3 py-2 transition-colors font-medium border-t border-[#E4E0DB] ${
                  isSuspended
                    ? "text-[#20885A] hover:bg-[#ECFDF5]"
                    : "text-[#DA1E28] hover:bg-[#FEF2F2]"
                }`}
                role="menuitem"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{isSuspended ? "Reactivate Partner" : "Suspend Partner"}</span>
              </button>
            );
          })()}
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111111] text-white px-4 py-3 rounded-[8px] shadow-lg flex items-center gap-3 border border-[#333333] text-xs">
          <span>{toastMsg}</span>
        </div>
      )}

      {statusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-5 space-y-4 border border-[#E4E0DB] shadow-xl">
            <h3 className="text-sm font-semibold text-[#111111]">
              {statusTarget.accountStatus === "SUSPENDED"
                ? "Reactivate Delivery Partner"
                : "Suspend Delivery Partner"}
            </h3>
            <p className="text-xs text-[#6B6667]">
              {statusTarget.accountStatus === "SUSPENDED"
                ? `Reactivating ${statusTarget.fullName} will allow them to go online and receive delivery assignments again.`
                : `Suspending ${statusTarget.fullName} will immediately set them offline and block all dispatch assignments and app access.`}
            </p>
            {statusTarget.accountStatus !== "SUSPENDED" && (
              <div>
                <label className="block text-[11px] font-medium text-[#111111] mb-1">
                  Suspension Reason (Optional)
                </label>
                <input
                  type="text"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="e.g. Document discrepancy or repeated delivery complaints"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#E4E0DB] bg-[#F7F7F5] text-xs text-[#111111] focus:bg-white focus:border-[#FF5A1F] outline-none"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStatusTarget(null)}
                disabled={updatingStatus}
                className="h-9 px-3.5 rounded-[8px] border border-[#E4E0DB] text-xs font-medium text-[#6B6667] hover:bg-[#F7F7F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAccountStatus}
                disabled={updatingStatus}
                className={`h-9 px-4 rounded-[8px] text-xs font-medium text-white transition-colors disabled:opacity-50 ${
                  statusTarget.accountStatus === "SUSPENDED"
                    ? "bg-[#20885A] hover:bg-[#166534]"
                    : "bg-[#DA1E28] hover:bg-[#B0161E]"
                }`}
              >
                {updatingStatus
                  ? "Updating..."
                  : statusTarget.accountStatus === "SUSPENDED"
                    ? "Confirm Reactivate"
                    : "Confirm Suspend"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
