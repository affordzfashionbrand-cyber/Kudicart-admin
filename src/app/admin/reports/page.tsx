"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  RefreshCw,
  ShoppingBag,
  Store,
  Truck,
  Star,
  PackageCheck,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { ReportCategory, ReportingPeriod } from "@/types/reports";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatINR } from "@/lib/utils";
import { api } from "@/lib/api";
import { isValidDateRange } from "@/lib/validation";

const REPORT_TABS: Array<{
  id: ReportCategory;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "ORDERS",
    label: "Total Orders & Sales",
    description: "GMV, platform commissions, payment method breakdown, and order states.",
    icon: ShoppingBag,
  },
  {
    id: "VENDORS",
    label: "Vendors Sales",
    description: "Per-boutique delivered volume, commission retained, and net payable.",
    icon: Store,
  },
  {
    id: "DRIVERS",
    label: "Delivery Partners",
    description: "Completed deliveries, fleet status, KYC health, and rider payouts.",
    icon: Truck,
  },
  {
    id: "REVIEWS",
    label: "Customer Reviews",
    description: "Verified product ratings, review sentiment, and moderation log.",
    icon: Star,
  },
  {
    id: "CATALOG",
    label: "Stocks & Inventory",
    description: "Live dark store SKU stock levels, units sold in period, and low-stock alerts.",
    icon: PackageCheck,
  },
];

const PERIOD_OPTIONS: Array<{ id: ReportingPeriod; label: string }> = [
  { id: "TODAY", label: "Today" },
  { id: "WEEK", label: "This Week" },
  { id: "MONTH", label: "This Month" },
  { id: "ALL", label: "All Time" },
  { id: "CUSTOM", label: "Custom Dates" },
];

export default function AdminReportsPage() {
  const [category, setCategory] = useState<ReportCategory>("ORDERS");
  const [period, setPeriod] = useState<ReportingPeriod>("MONTH");
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split("T")[0];
  });
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Record<string, any>[]>([]);

  const loadReport = useCallback(async () => {
    if (period === "CUSTOM" && !isValidDateRange(customStart, customEnd)) {
      setError("End date must be on or after the start date.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.reports.getMetrics(category, {
        dateRange: period,
        ...(period === "CUSTOM" ? { startDate: customStart, endDate: customEnd } : {}),
      });
      setSummary(res?.summary || {});
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch (err: unknown) {
      setRows([]);
      setSummary({});
      setError(err instanceof Error ? err.message : "Failed to generate report.");
    } finally {
      setLoading(false);
    }
  }, [category, period, customStart, customEnd]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      const csvText = await api.reports.downloadCsv(category, {
        dateRange: period,
        ...(period === "CUSTOM" ? { startDate: customStart, endDate: customEnd } : {}),
      });
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `kudicart_${category.toLowerCase()}_${period.toLowerCase()}_${new Date()
        .toISOString()
        .split("T")[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  };

  const activeTabInfo = REPORT_TABS.find((t) => t.id === category)!;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
            Reports &amp; Exports
          </h1>
          <p className="text-[13px] text-[#6B6667] mt-1">
            Generate live database reports for orders, vendor sales, delivery partners, reviews, and stock inventory.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadReport()}
            disabled={loading}
            className="h-9 px-3.5 rounded-[8px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#111111] inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#FF5A1F]" : "text-[#6B6667]"}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            disabled={exporting || loading}
            className="h-9 px-4 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? "Exporting CSV..." : "Export CSV"}</span>
          </button>
        </div>
      </section>

      {/* Report Category Selector */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`text-left p-3.5 rounded-[10px] border transition-colors ${
                active
                  ? "bg-[#FFF0E8] border-[#FF5A1F] shadow-xs"
                  : "bg-white border-[#E4E0DB] hover:bg-[#F7F7F5]"
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`w-4 h-4 ${active ? "text-[#FF5A1F]" : "text-[#6B6667]"}`} />
                <span className="text-xs font-semibold text-[#111111]">{tab.label}</span>
              </div>
              <p className="text-[11px] text-[#6B6667] line-clamp-2">{tab.description}</p>
            </button>
          );
        })}
      </section>

      {/* Date Range Controls */}
      <section className="bg-white p-3.5 rounded-[10px] border border-[#E4E0DB] flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6667] mr-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Period:</span>
          </span>
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`h-8 px-3 rounded-[8px] border text-xs font-medium transition-colors ${
                period === opt.id
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-[#F7F7F5] text-[#111111] border-[#E4E0DB] hover:bg-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {period === "CUSTOM" && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="text-[#6B6667]">From</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-8 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-[#F7F7F5] text-[#111111]"
            />
            <label className="text-[#6B6667]">To</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-8 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-[#F7F7F5] text-[#111111]"
            />
          </div>
        )}
      </section>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-[8px] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary KPIs */}
      {Object.keys(summary).length > 0 && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(summary).map(([key, val]) => {
            const label = key
              .replace(/([A-Z])/g, " $1")
              .replace(/^./, (s) => s.toUpperCase());
            const isCurrency = /gmv|sales|commission|payable|payout|value/i.test(key);
            return (
              <div
                key={key}
                className="bg-white p-3.5 rounded-[10px] border border-[#E4E0DB] shadow-2xs"
              >
                <div className="text-[11px] font-medium text-[#6B6667]">{label}</div>
                <div className="text-lg font-bold text-[#111111] font-mono mt-1">
                  {isCurrency ? formatINR(Number(val) || 0) : Number(val).toLocaleString()}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Data Preview Table */}
      <section className="bg-white rounded-[10px] border border-[#E4E0DB] overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-[#F7F7F5] border-b border-[#E4E0DB] flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[#111111]">
            {activeTabInfo.label} Preview ({rows.length} rows)
          </h2>
          <span className="text-[11px] text-[#6B6667] font-mono">
            {period === "CUSTOM" ? `${customStart} -> ${customEnd}` : period}
          </span>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#6B6667]">
              Aggregating database metrics...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-10">
              <EmptyState
                title="No records in selected period"
                description="Try switching to This Month or All Time to view historical transactions."
                actionLabel="Switch to All Time"
                onAction={() => setPeriod("ALL")}
                icon="analytics"
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="h-10 bg-[#F7F7F5]/70 border-b border-[#E4E0DB] text-[#6B6667] text-xs font-medium">
                  {Object.keys(rows[0]).map((colKey) => (
                    <th key={colKey} className="py-2 px-3 font-medium whitespace-nowrap">
                      {colKey
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, (s) => s.toUpperCase())}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0DB] text-xs text-[#111111]">
                {rows.map((row, idx) => (
                  <tr key={idx} className="h-11 hover:bg-[#F7F7F5]/50">
                    {Object.entries(row).map(([colKey, cellVal]) => {
                      const isMoney = /gmv|sales|commission|payable|payout|mrp|price/i.test(
                        colKey
                      );
                      const formatted =
                        typeof cellVal === "boolean"
                          ? cellVal
                            ? "Yes"
                            : "No"
                          : isMoney && typeof cellVal === "number"
                            ? formatINR(cellVal)
                            : /dateTime/i.test(colKey) && cellVal
                              ? new Date(String(cellVal)).toLocaleString()
                              : String(cellVal ?? "—");
                      return (
                        <td
                          key={colKey}
                          className="py-2 px-3 whitespace-nowrap max-w-[260px] truncate"
                          title={formatted}
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
