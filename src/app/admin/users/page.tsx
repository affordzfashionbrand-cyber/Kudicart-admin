"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SearchInput } from "@/components/ui/SearchInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { CustomerUser } from "@/types/users";

import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

export default function AdminUsersPage() {
  const [customers, setCustomers] = useState<CustomerUser[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("ALL");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Suspension Modal state
  const [statusTarget, setStatusTarget] = useState<CustomerUser | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Load customers directly from backend database
  const loadCustomers = useCallback(() => {
    setIsLoading(true);
    setError(null);

    api.users
      .list({
        page: currentPage,
        limit: pageSize,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        ...(dateFilter !== "ALL" ? { dateRange: dateFilter } : {}),
      })
      .then((res) => {
        const rows = Array.isArray(res?.data) ? res.data : [];
        setCustomers(rows);
        setTotalRecords(typeof res?.total === "number" ? res.total : rows.length);
        setTotalPages(typeof res?.totalPages === "number" ? res.totalPages : Math.max(1, Math.ceil(rows.length / pageSize)));
      })
      .catch(() => {
        setError("Failed to load customer directory.");
        setCustomers([]);
        setTotalRecords(0);
        setTotalPages(1);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [currentPage, pageSize, debouncedSearch, statusFilter, dateFilter]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, dateFilter]);

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setDateFilter("ALL");
    setCurrentPage(1);
  };

  const handleConfirmAccountStatus = async () => {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    const nextStatus = statusTarget.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      await api.users.updateStatus(statusTarget.id, {
        status: nextStatus,
        reason: nextStatus === "SUSPENDED" ? suspendReason.trim() || "Suspended by Admin" : "Reactivated by Admin",
      });
      setCustomers((prev) =>
        prev.map((c) => (c.id === statusTarget.id ? { ...c, status: nextStatus } : c))
      );
      setToastMsg(
        `${statusTarget.name} has been ${nextStatus === "SUSPENDED" ? "suspended" : "reactivated"}.`
      );
      setTimeout(() => setToastMsg(null), 4000);
      setStatusTarget(null);
      setSuspendReason("");
    } catch (err: any) {
      setToastMsg(err?.message || "Failed to update user account status.");
      setTimeout(() => setToastMsg(null), 4000);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExportCSV = () => {
    if (!customers.length) return;
    const escapeCsv = (val: string) => `"${String(val || "").replace(/"/g, '""')}"`;
    const csvContent =
      "Customer ID,Name,Email,Phone,Registration Date,Status\n" +
      customers
        .map((c) =>
          [
            escapeCsv(c.customerNumber),
            escapeCsv(c.name),
            escapeCsv(c.email),
            escapeCsv(c.phone),
            escapeCsv(c.registrationDate),
            escapeCsv(c.status),
          ].join(",")
        )
        .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStr = new Date().toISOString().split("T")[0];
    link.href = url;
    link.setAttribute("download", `affordz_customers_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto box-border min-w-0 px-4 sm:px-5 lg:px-6 pt-3.5 sm:pt-4 pb-8 space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E4E0DB]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
              Users
            </h1>
            <span className="px-2 py-0.5 rounded bg-[#F4F1EA] text-[#6B6667] border border-[#E4E0DB] text-xs font-medium tabular-nums">
              {totalRecords} Customers
            </span>
          </div>
          <p className="text-xs text-[#6B6667] mt-0.5">
            Directory of registered marketplace customers and account details.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={isLoading || customers.length === 0}
            className="h-9 px-3 rounded-[8px] bg-white border border-[#E4E0DB] text-[#111111] hover:bg-[#F7F7F5] transition-colors flex items-center gap-1.5 text-xs font-medium shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[18px] text-[#6B6667]">download</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search Input */}
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search customer by name, email, phone, or ID..."
            className="w-full sm:w-80"
          />

          {/* Status Dropdown */}
          <CustomSelect
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter customers by status"
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "ACTIVE", label: "Active" },
              { value: "SUSPENDED", label: "Suspended" },
            ]}
          />

          {/* Registration Date Dropdown */}
          <CustomSelect
            value={dateFilter}
            onChange={setDateFilter}
            ariaLabel="Filter customers by registration date"
            options={[
              { value: "ALL", label: "All Time" },
              { value: "TODAY", label: "Registered Today" },
              { value: "7_DAYS", label: "Last 7 Days" },
              { value: "30_DAYS", label: "Last 30 Days" },
            ]}
          />

          {(searchTerm || statusFilter !== "ALL" || dateFilter !== "ALL") && (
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
          Showing <span className="font-semibold text-[#111111]">{customers.length}</span> of {totalRecords} customers
        </div>
      </div>

      {/* Customer Data Table */}
      <div className="bg-white border border-[#E4E0DB] rounded-[10px] overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-12 text-center text-[#6B6667] space-y-2">
            <p className="text-xs font-medium">Loading customer directory...</p>
          </div>
        ) : error && customers.length === 0 ? (
          <div className="p-12 text-center text-[#6B6667] space-y-3">
            <p className="text-xs text-[#DA1E28] font-medium">{error}</p>
            <button
              type="button"
              onClick={loadCustomers}
              className="px-3 py-1.5 rounded-[8px] bg-[#FF5A1F] text-white text-xs font-medium hover:bg-[#D94B17]"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-xs font-medium text-[#6B6667]">
                  <th className="px-4 sm:px-5 py-0 font-medium">Customer ID</th>
                  <th className="px-4 py-0 font-medium">Customer</th>
                  <th className="px-4 py-0 font-medium whitespace-nowrap">Phone</th>
                  <th className="px-4 py-0 font-medium whitespace-nowrap">Registration Date</th>
                  <th className="px-4 py-0 font-medium text-center whitespace-nowrap">Orders</th>
                  <th className="px-4 py-0 font-medium text-right whitespace-nowrap">Total Spent</th>
                  <th className="px-4 py-0 font-medium text-center whitespace-nowrap">Status</th>
                  <th className="px-4 sm:px-5 py-0 font-medium text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0DB] text-[13px] text-[#111111]">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-[#6B6667]">
                      <p className="font-medium text-[#111111]">No customers found</p>
                      <p className="text-xs text-[#6B6667] mt-1">Try modifying your search or filters</p>
                    </td>
                  </tr>
                ) : (
                  customers.map((customer) => (
                    <tr key={customer.id} className="h-12 hover:bg-[#F7F7F5]/50 transition-colors">
                      <td className="px-4 sm:px-5 py-0 font-mono text-xs font-medium text-[#111111] whitespace-nowrap">
                        <Link href={`/admin/users/${customer.id}`} className="hover:text-[#FF5A1F]">
                          {customer.customerNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-0">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#FFF0E8] text-[#D94B17] font-medium text-[11px] flex items-center justify-center shrink-0 border border-[#FF5A1F]/20">
                            {getInitials(customer.name)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <Link
                              href={`/admin/users/${customer.id}`}
                              className="font-medium text-[#111111] hover:text-[#FF5A1F] truncate"
                            >
                              {customer.name}
                            </Link>
                            <span className="text-xs text-[#6B6667] truncate max-w-[180px]">
                              {customer.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-0 font-mono text-xs text-[#6B6667] whitespace-nowrap tabular-nums">
                        {customer.phone}
                      </td>
                      <td className="px-4 py-0 text-xs text-[#6B6667] whitespace-nowrap">
                        {customer.registrationDate}
                      </td>
                      <td className="px-4 py-0 text-center whitespace-nowrap font-medium tabular-nums">
                        {customer.totalOrders}
                      </td>
                      <td className="px-4 py-0 font-semibold text-[#111111] text-right tabular-nums whitespace-nowrap">
                        ₹{(customer.totalSpent ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-0 text-center whitespace-nowrap">
                        <StatusBadge status={customer.status} variant="user" />
                      </td>
                      <td className="px-4 sm:px-5 py-0 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setStatusTarget(customer);
                              setSuspendReason("");
                            }}
                            className={cn(
                              "text-xs font-medium px-2 py-0.5 rounded border transition-colors",
                              customer.status === "ACTIVE"
                                ? "text-[#DA1E28] border-[#FECACA] bg-[#FEF2F2] hover:bg-[#DA1E28] hover:text-white"
                                : "text-[#20885A] border-[#A7F3D0] bg-[#ECFDF5] hover:bg-[#20885A] hover:text-white"
                            )}
                          >
                            {customer.status === "ACTIVE" ? "Suspend" : "Activate"}
                          </button>
                          <Link
                            href={`/admin/users/${customer.id}`}
                            className="text-xs font-medium text-[#FF5A1F] hover:text-[#D94B17] hover:bg-[#FFF0E8] px-2 py-0.5 rounded transition-colors inline-flex items-center gap-0.5"
                          >
                            <span>View</span>
                            <span className="material-symbols-outlined text-[13px]">arrow_forward</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && totalRecords > 0 && (
          <div className="px-4 sm:px-5 py-3 border-t border-[#E4E0DB] bg-[#F7F7F5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B6667]">
            <div>
              Showing <span className="font-semibold text-[#111111]">{(currentPage - 1) * pageSize + 1}</span> to{" "}
              <span className="font-semibold text-[#111111]">{Math.min(currentPage * pageSize, totalRecords)}</span> of{" "}
              <span className="font-semibold text-[#111111]">{totalRecords}</span> entries
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage <= 1}
                className="px-2.5 py-1 rounded-[6px] border border-[#E4E0DB] bg-white text-[#6B6667] text-xs hover:bg-[#F4F1EA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setCurrentPage(pg)}
                  className={cn(
                    "w-7 h-7 rounded-[6px] border text-xs font-medium transition-colors",
                    currentPage === pg
                      ? "border-[#FF5A1F] bg-[#FF5A1F] text-white"
                      : "border-[#E4E0DB] bg-white text-[#6B6667] hover:bg-[#F4F1EA]"
                  )}
                >
                  {pg}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1 rounded-[6px] border border-[#E4E0DB] bg-white text-[#6B6667] text-xs hover:bg-[#F4F1EA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111111] text-white px-4 py-3 rounded-[8px] shadow-lg flex items-center gap-3 border border-[#333333] text-xs">
          <span>{toastMsg}</span>
        </div>
      )}

      {statusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-5 space-y-4 border border-[#E4E0DB] shadow-xl">
            <h3 className="text-sm font-semibold text-[#111111]">
              {statusTarget.status === "ACTIVE" ? "Suspend Customer Account" : "Reactivate Customer Account"}
            </h3>
            <p className="text-xs text-[#6B6667]">
              {statusTarget.status === "ACTIVE"
                ? `Suspending ${statusTarget.name} (${statusTarget.customerNumber}) will prevent them from placing orders or accessing their account.`
                : `Reactivating ${statusTarget.name} (${statusTarget.customerNumber}) will restore full marketplace access.`}
            </p>
            {statusTarget.status === "ACTIVE" && (
              <div>
                <label className="block text-[11px] font-medium text-[#111111] mb-1">
                  Suspension Reason (Optional)
                </label>
                <input
                  type="text"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="e.g. Policy violation or suspicious activity"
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
                className={cn(
                  "h-9 px-4 rounded-[8px] text-xs font-medium text-white transition-colors disabled:opacity-50",
                  statusTarget.status === "ACTIVE"
                    ? "bg-[#DA1E28] hover:bg-[#B0161E]"
                    : "bg-[#20885A] hover:bg-[#166534]"
                )}
              >
                {updatingStatus
                  ? "Updating..."
                  : statusTarget.status === "ACTIVE"
                    ? "Confirm Suspend"
                    : "Confirm Activate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
