"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  RefreshCw,
  ArrowLeft,
  Wallet,
  Percent,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { adminApi } from "@/lib/api";
import { formatINR } from "@/lib/utils";

type VendorReportsData = Awaited<ReturnType<typeof adminApi.vendorPortal.getReports>>;

export default function VendorReportsPage() {
  const [report, setReport] = useState<VendorReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminApi.vendorPortal.getReports();
      setReport(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load vendor reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const res = await adminApi.vendorPortal.exportReportsCsv();
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || "vendor-settlements.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || "Failed to export settlement CSV.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
              Store Reports &amp; Settlements
            </h1>
            {report?.storeName && (
              <span className="px-2.5 py-0.5 rounded-[6px] text-xs font-medium bg-[#FFF0E8] text-[#D94B17] border border-[#FF5A1F]/20">
                {report.storeName}
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B6667] mt-1">
            Store-specific sales reconciliations, category commission breakdowns, and settlement CSV exports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadReports()}
            disabled={loading}
            className="h-9 px-3 rounded-[8px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#111111] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            disabled={loading || exporting || !report}
            className="h-9 px-3.5 rounded-[8px] bg-[#111111] hover:bg-[#333333] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[10px] text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {loading && !report ? (
        <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-10 text-center text-xs text-[#6B6667]">
          <RefreshCw className="w-5 h-5 animate-spin text-[#FF5A1F] mx-auto mb-2" />
          Loading store settlement report...
        </div>
      ) : report ? (
        <>
          {/* Financial KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6667]">
                <span>Gross Store Revenue</span>
                <BarChart3 className="w-3.5 h-3.5 text-[#FF5A1F]" />
              </div>
              <div className="text-xl font-bold text-[#111111] tabular-nums">
                {formatINR(report.grossRevenue)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6667]">
                <span>Commission Deducted</span>
                <Percent className="w-3.5 h-3.5 text-[#B45309]" />
              </div>
              <div className="text-xl font-bold text-[#B45309] tabular-nums">
                {formatINR(report.commissionClaimed)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6667]">
                <span>Net Store Earnings</span>
                <Wallet className="w-3.5 h-3.5 text-[#20885A]" />
              </div>
              <div className="text-xl font-bold text-[#20885A] tabular-nums">
                {formatINR(report.netEarnings)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6667]">
                <span>Settled Payouts</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#20885A]" />
              </div>
              <div className="text-xl font-bold text-[#111111] tabular-nums">
                {formatINR(report.settledPayouts)}
              </div>
            </div>
            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6667]">
                <span>Pending Balance</span>
                <Clock className="w-3.5 h-3.5 text-[#FF5A1F]" />
              </div>
              <div className="text-xl font-bold text-[#FF5A1F] tabular-nums">
                {formatINR(report.pendingBalance)}
              </div>
            </div>
          </div>

          {/* Order Summary & Category Commissions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#111111]">Store Order Performance</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB]">
                  <span className="text-[#6B6667]">Total Store Orders</span>
                  <p className="text-lg font-bold text-[#111111] mt-0.5">
                    {report.orderSummary?.totalOrders ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-[8px] bg-[#ECFDF5] border border-[#A7F3D0]">
                  <span className="text-[#20885A]">Delivered Orders</span>
                  <p className="text-lg font-bold text-[#20885A] mt-0.5">
                    {report.orderSummary?.deliveredCount ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-[8px] bg-[#FFFBEB] border border-[#FDE68A]">
                  <span className="text-[#B45309]">Returned / Returning</span>
                  <p className="text-lg font-bold text-[#B45309] mt-0.5">
                    {report.orderSummary?.returnedCount ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA]">
                  <span className="text-[#B91C1C]">Cancelled / Failed</span>
                  <p className="text-lg font-bold text-[#B91C1C] mt-0.5">
                    {report.orderSummary?.cancelledCount ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#111111]">Category Commission Rates</h2>
              {(report.categoryCommissions || []).length === 0 ? (
                <p className="text-xs text-[#6B6667] py-4">
                  No category-specific commission overrides configured.
                </p>
              ) : (
                <div className="divide-y divide-[#E4E0DB] text-xs">
                  {(report.categoryCommissions || []).map((cc) => (
                    <div key={cc.categoryId} className="py-2 flex items-center justify-between">
                      <span className="font-medium text-[#111111]">{cc.categoryName}</span>
                      <span className="font-mono font-semibold text-[#FF5A1F]">
                        {cc.commissionRate}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Ledger Transactions */}
          <div className="bg-white border border-[#E4E0DB] rounded-[10px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E0DB] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#111111]">Recent Store Ledger Entries</h2>
              <Link
                href="/vendor/orders"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#FF5A1F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>View Live Store Orders</span>
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-[#6B6667] font-medium">
                    <th className="px-4">Date</th>
                    <th className="px-4">Type</th>
                    <th className="px-4">Description</th>
                    <th className="px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0DB]">
                  {(report.recentTransactions || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#6B6667]">
                        No settlement ledger entries recorded for your store yet.
                      </td>
                    </tr>
                  ) : (
                    (report.recentTransactions || []).map((tx) => (
                      <tr key={tx.id} className="h-11 hover:bg-[#FAF9F6]">
                        <td className="px-4 font-mono text-[#6B6667] whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString("en-IN")}
                        </td>
                        <td className="px-4 font-medium text-[#111111] whitespace-nowrap">
                          {tx.entryType}
                        </td>
                        <td className="px-4 text-[#6B6667]">{tx.description || "—"}</td>
                        <td className="px-4 text-right font-mono font-semibold text-[#111111] whitespace-nowrap">
                          {formatINR(tx.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
