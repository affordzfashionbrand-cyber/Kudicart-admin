"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Download,
  RefreshCw,
  FilterX,
  User,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  X,
  FileText,
  Clock,
  AlertTriangle,
  Truck,
  Paperclip,
  UserCheck,
} from "lucide-react";
import { SupportTicketItem, TicketStatus } from "@/types/support";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/SearchInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { formatINR } from "@/lib/utils";
import { api } from "@/lib/api";

type SupportSourceFilter = "ALL" | "CUSTOMER" | "DRIVER";

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<SupportSourceFilter>("ALL");
  const [sourceCounts, setSourceCounts] = useState<{ all: number; customer: number; driver: number } | null>(null);
  const [adminAssignees, setAdminAssignees] = useState<string[]>([]);
  const [updatingAssignee, setUpdatingAssignee] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<string>("ALL"); // ALL, OPEN, IN_PROGRESS, RESOLVED, CLOSED
  const [searchTerm, setSearchTerm] = useState<string>("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadTickets = useCallback(
    async (showRefreshToast = false) => {
      setLoading(true);
      setApiError(null);
      try {
        const res = await api.support.list({
          limit: 100,
          ...(sourceFilter !== "ALL" ? { source: sourceFilter } : {}),
          ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
          ...(activeTab !== "ALL" ? { status: activeTab } : {}),
          ...(categoryFilter !== "ALL" ? { category: categoryFilter } : {}),
          ...(priorityFilter !== "ALL" ? { priority: priorityFilter } : {}),
          ...(assigneeFilter !== "ALL" ? { assignee: assigneeFilter } : {}),
        });
        const items = Array.isArray(res?.data) ? res.data : [];
        setTickets(items);
        setSourceCounts(res?.sourceCounts ?? null);
        setSelectedTicket((prev) => {
          if (prev && items.some((t) => t.id === prev.id)) {
            return items.find((t) => t.id === prev.id) || null;
          }
          return items[0] || null;
        });
        if (showRefreshToast) {
          showToast("Support ticket list refreshed from backend.");
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Unable to load support tickets from the backend.";
        setTickets([]);
        setSourceCounts(null);
        setSelectedTicket(null);
        setApiError(message);
      } finally {
        setLoading(false);
      }
    },
    [sourceFilter, debouncedSearch, activeTab, categoryFilter, priorityFilter, assigneeFilter]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qsSource = new URLSearchParams(window.location.search).get("source")?.toUpperCase();
      if (qsSource === "DRIVER" || qsSource === "CUSTOMER") {
        setSourceFilter(qsSource);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await api.userAccess.listUsers();
        if (!active || !Array.isArray(res?.data)) return;
        const names = Array.from(
          new Set(
            res.data
              .filter((u: any) => u.status !== "SUSPENDED" && u.accountType !== "VENDOR")
              .map((u: any) => String(u.name || u.email || "").trim())
              .filter(Boolean)
          )
        );
        setAdminAssignees(names);
      } catch {
        // Non-blocking fallback when access list isn't mocked or available
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void loadTickets(false);
  }, [loadTickets]);

  useEffect(() => {
    setResolutionNotes("");
  }, [selectedTicket?.id]);

  const categoryOptions = useMemo(() => {
    return Array.from(new Set(tickets.map((t) => t.category).filter(Boolean))).sort();
  }, [tickets]);

  const assigneeOptions = useMemo(() => {
    return Array.from(
      new Set([
        ...adminAssignees,
        ...tickets
          .map((t) => t.assignee)
          .filter((a) => Boolean(a) && a.toLowerCase() !== "unassigned"),
      ])
    ).sort();
  }, [tickets, adminAssignees]);

  const resolvedSourceCounts = useMemo(() => {
    if (sourceCounts) return sourceCounts;
    const driverCount = tickets.filter(
      (t) => t.ticketSource === "DRIVER" || Boolean(t.driverInfo)
    ).length;
    return {
      all: tickets.length,
      customer: tickets.length - driverCount,
      driver: driverCount,
    };
  }, [sourceCounts, tickets]);

  // Tab counts
  const allCount = tickets.length;
  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const inProgressCount = tickets.filter((t) => t.status === "IN_PROGRESS").length;
  const resolvedCount = tickets.filter((t) => t.status === "RESOLVED").length;
  const closedCount = tickets.filter((t) => t.status === "CLOSED").length;

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const ticketSource =
        t.ticketSource === "DRIVER" || Boolean(t.driverInfo) ? "DRIVER" : "CUSTOMER";
      if (sourceFilter !== "ALL" && ticketSource !== sourceFilter) {
        return false;
      }

      // Tab filter
      if (activeTab !== "ALL" && t.status !== activeTab) {
        return false;
      }

      // Search keyword
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesId = t.id.toLowerCase().includes(q);
        const matchesCustomer = t.customerName.toLowerCase().includes(q) || t.customerEmail.toLowerCase().includes(q);
        const matchesSubject = t.subject.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
        const matchesOrder = t.orderNumber.toLowerCase().includes(q);
        if (!matchesId && !matchesCustomer && !matchesSubject && !matchesOrder) return false;
      }

      // Category
      if (categoryFilter !== "ALL" && t.category !== categoryFilter) {
        return false;
      }

      // Priority
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) {
        return false;
      }

      // Assignee
      if (assigneeFilter !== "ALL") {
        if (assigneeFilter === "UNASSIGNED" && t.assignee.toLowerCase() !== "unassigned") return false;
        if (assigneeFilter !== "UNASSIGNED" && !t.assignee.toLowerCase().includes(assigneeFilter.toLowerCase())) return false;
      }

      return true;
    });
  }, [tickets, sourceFilter, activeTab, searchTerm, categoryFilter, priorityFilter, assigneeFilter]);

  const clearFilters = () => {
    setSourceFilter("ALL");
    setSearchTerm("");
    setCategoryFilter("ALL");
    setPriorityFilter("ALL");
    setAssigneeFilter("ALL");
  };

  const handleAssignAgent = async (assigneeValue: string) => {
    if (!selectedTicket) return;
    setUpdatingAssignee(true);
    try {
      await api.support.updateTicket(selectedTicket.id, { assignee: assigneeValue });
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicket.id ? { ...t, assignee: assigneeValue } : t))
      );
      setSelectedTicket((prev) => (prev ? { ...prev, assignee: assigneeValue } : null));
      showToast(`Ticket #${selectedTicket.id} assigned to ${assigneeValue}.`, "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to reassign ticket.", "error");
    } finally {
      setUpdatingAssignee(false);
    }
  };

  const handleExportCsv = () => {
    const headers = "Ticket ID,Time,Customer,Email,Phone,Category,Order,Amount,Status,Priority,Assignee,Subject\n";
    const rows = filteredTickets
      .map(
        (t) =>
          `"${t.id}","${t.timeAgo}","${t.customerName}","${t.customerEmail}","${t.customerPhone}","${t.category}","${t.orderNumber}",${t.orderAmount},"${t.status}","${t.priority}","${t.assignee}","${t.subject.replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `affordz_support_tickets_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredTickets.length} support tickets.`);
  };

  const handleTransition = async (newStatus: TicketStatus, requireRemarks = false) => {
    if (!selectedTicket) return;
    const trimmedNotes = resolutionNotes.trim();
    if (requireRemarks && !trimmedNotes) {
      showToast("Please enter a reply or resolution note first.", "error");
      return;
    }
    try {
      await api.support.updateTicket(selectedTicket.id, {
        status: newStatus,
        ...(trimmedNotes ? { resolutionRemarks: trimmedNotes } : {}),
      });
      const nextResolvedAt =
        newStatus === "RESOLVED" || newStatus === "CLOSED"
          ? new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : selectedTicket.resolvedAt;
      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicket.id
            ? {
                ...t,
                status: newStatus,
                ...(trimmedNotes ? { resolutionRemarks: trimmedNotes } : {}),
                resolvedAt: nextResolvedAt,
              }
            : t
        )
      );
      setSelectedTicket((prev) =>
        prev
          ? {
              ...prev,
              status: newStatus,
              ...(trimmedNotes ? { resolutionRemarks: trimmedNotes } : {}),
              resolvedAt: nextResolvedAt,
            }
          : null
      );
      setResolutionNotes("");
      showToast(`Ticket #${selectedTicket.id} updated to ${newStatus}.`, "success");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update ticket status.";
      showToast(message, "error");
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1440px] w-full mx-auto select-none">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className={`fixed top-20 right-8 z-50 p-4 rounded-[8px] shadow-lg border flex items-center gap-3 animate-in fade-in slide-in-from-top-4 ${
            toastMessage.type === "success"
              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#20885A]"
              : "bg-[#FEF2F2] border-[#ffdad6] text-[#DA1E28]"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span className="text-xs font-medium">{toastMessage.text}</span>
        </div>
      )}

      {/* ================= SECTION 1: PAGE HEADER ================= */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
            Support Tickets
          </h1>
          <p className="text-[13px] text-[#6B6667] mt-1">
            Connected helpdesk for customer inquiries and delivery partner support tickets.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => loadTickets(true)}
            disabled={loading}
            className="h-9 px-3.5 rounded-[8px] border border-[#E4E0DB] bg-white text-[#111111] text-xs font-medium hover:bg-[#F7F7F5] transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            title="Refresh Queue"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#FF5A1F]" : "text-[#6B6667]"}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCsv}
            disabled={filteredTickets.length === 0}
            className="h-9 px-3.5 rounded-[8px] border border-[#E4E0DB] bg-white text-[#111111] text-xs font-medium hover:bg-[#F7F7F5] transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#6B6667]" />
            <span>Export CSV</span>
          </button>
        </div>
      </section>

      {apiError && (
        <div className="bg-[#FEF2F2] border border-[#ffdad6] text-[#DA1E28] rounded-[10px] px-4 py-3 text-xs flex items-center justify-between gap-3">
          <span>{apiError}</span>
          <button
            onClick={() => loadTickets(false)}
            className="px-2.5 py-1 rounded-[6px] bg-white border border-[#ffdad6] font-medium hover:bg-[#fff5f5] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ================= SECTION 2A: SOURCE QUEUE SWITCHER ================= */}
      <section className="flex flex-wrap items-center gap-2">
        {[
          {
            id: "ALL" as SupportSourceFilter,
            label: "All Channels",
            count: resolvedSourceCounts.all,
          },
          {
            id: "CUSTOMER" as SupportSourceFilter,
            label: "Customer Support",
            count: resolvedSourceCounts.customer,
          },
          {
            id: "DRIVER" as SupportSourceFilter,
            label: "Driver Support",
            count: resolvedSourceCounts.driver,
          },
        ].map((channel) => {
          const isActive = sourceFilter === channel.id;
          return (
            <button
              key={channel.id}
              type="button"
              onClick={() => setSourceFilter(channel.id)}
              className={`h-8 px-3 rounded-[8px] border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                isActive
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-[#E4E0DB] hover:bg-[#F7F7F5]"
              }`}
            >
              {channel.id === "DRIVER" ? (
                <Truck className="w-3.5 h-3.5" />
              ) : channel.id === "CUSTOMER" ? (
                <User className="w-3.5 h-3.5" />
              ) : null}
              <span>{channel.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-[4px] font-mono text-[10px] ${
                  isActive ? "bg-white/15 text-white" : "bg-[#F4F1EA] text-[#6B6667]"
                }`}
              >
                {channel.count}
              </span>
            </button>
          );
        })}
      </section>

      {/* ================= SECTION 2: QUEUE STATUS TABS ================= */}
      <nav className="flex items-center border-b border-[#E4E0DB] gap-6 text-xs whitespace-nowrap overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab("ALL")}
          className={`pb-2.5 flex items-center gap-1.5 font-medium transition-colors border-b-2 -mb-[1px] ${
            activeTab === "ALL"
              ? "text-[#FF5A1F] border-[#FF5A1F]"
              : "text-[#6B6667] hover:text-[#111111] border-transparent"
          }`}
        >
          <span>All Tickets</span>
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#F4F1EA] text-[#6B6667] font-mono text-[10px]">
            {allCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("OPEN")}
          className={`pb-2.5 flex items-center gap-1.5 font-medium transition-colors border-b-2 -mb-[1px] ${
            activeTab === "OPEN"
              ? "text-[#C9822E] border-[#C9822E]"
              : "text-[#6B6667] hover:text-[#111111] border-transparent"
          }`}
        >
          <span>Open</span>
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#FFFBEB] text-[#C9822E] border border-[#FDE68A] font-mono text-[10px]">
            {openCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("IN_PROGRESS")}
          className={`pb-2.5 flex items-center gap-1.5 font-medium transition-colors border-b-2 -mb-[1px] ${
            activeTab === "IN_PROGRESS"
              ? "text-[#FF5A1F] border-[#FF5A1F]"
              : "text-[#6B6667] hover:text-[#111111] border-transparent"
          }`}
        >
          <span>In Progress</span>
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#FFF0E8] text-[#FF5A1F] border border-[#FF5A1F]/20 font-mono text-[10px]">
            {inProgressCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("RESOLVED")}
          className={`pb-2.5 flex items-center gap-1.5 font-medium transition-colors border-b-2 -mb-[1px] ${
            activeTab === "RESOLVED"
              ? "text-[#20885A] border-[#20885A]"
              : "text-[#6B6667] hover:text-[#111111] border-transparent"
          }`}
        >
          <span>Resolved</span>
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#ECFDF5] text-[#20885A] font-mono text-[10px]">
            {resolvedCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("CLOSED")}
          className={`pb-2.5 flex items-center gap-1.5 font-medium transition-colors border-b-2 -mb-[1px] ${
            activeTab === "CLOSED"
              ? "text-[#111111] border-[#111111]"
              : "text-[#6B6667] hover:text-[#111111] border-transparent"
          }`}
        >
          <span>Closed</span>
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#F4F1EA] text-[#6B6667] font-mono text-[10px]">
            {closedCount}
          </span>
        </button>
      </nav>

      {/* ================= SECTION 3: SEARCH & MULTI-PARAM FILTERS ================= */}
      <section className="bg-white p-3 rounded-[10px] border border-[#E4E0DB] flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-1 items-center gap-2.5 min-w-[280px] flex-wrap">
          {/* Keyword Search */}
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search tickets by ID, customer, order ID, or subject..."
            className="w-full max-w-md"
          />

          {/* Issue Category Filter */}
          <CustomSelect
            value={categoryFilter}
            onChange={setCategoryFilter}
            ariaLabel="Filter support tickets by category"
            options={[
              { value: "ALL", label: "All Categories" },
              ...categoryOptions.map((cat) => ({ value: cat, label: cat })),
            ]}
          />

          {/* Priority Filter */}
          <CustomSelect
            value={priorityFilter}
            onChange={setPriorityFilter}
            ariaLabel="Filter support tickets by priority"
            options={[
              { value: "ALL", label: "All Priorities" },
              { value: "URGENT", label: "Urgent Priority" },
              { value: "HIGH", label: "High Priority" },
              { value: "MEDIUM", label: "Medium Priority" },
              { value: "NORMAL", label: "Normal Priority" },
              { value: "LOW", label: "Low Priority" },
            ]}
          />

          {/* Assignee Filter */}
          <CustomSelect
            value={assigneeFilter}
            onChange={setAssigneeFilter}
            ariaLabel="Filter support tickets by assignee"
            options={[
              { value: "ALL", label: "All Assignees" },
              ...assigneeOptions.map((assignee) => ({ value: assignee, label: assignee })),
              { value: "UNASSIGNED", label: "Unassigned" },
            ]}
          />
        </div>

        {/* Clear Filters Action */}
        {(searchTerm || categoryFilter !== "ALL" || priorityFilter !== "ALL" || assigneeFilter !== "ALL") && (
          <button
            onClick={clearFilters}
            className="text-xs font-medium text-[#6B6667] hover:text-[#FF5A1F] flex items-center gap-1 pr-2 transition-colors"
          >
            <FilterX className="w-3.5 h-3.5" />
            <span>Clear Filters</span>
          </button>
        )}
      </section>

      {/* ================= SECTION 4 & 5: WORKBENCH SPLIT LAYOUT ================= */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Table View (7 Cols) */}
        <div className="xl:col-span-7 bg-white rounded-[10px] border border-[#E4E0DB] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-[#6B6667] text-xs font-medium">
                  <th className="py-2 pl-4 pr-2 font-medium">Ticket ID</th>
                  <th className="py-2 px-2 font-medium">Requester</th>
                  <th className="py-2 px-2 font-medium">Category / Order</th>
                  <th className="py-2 px-2 font-medium">Status</th>
                  <th className="py-2 px-2 font-medium">Priority</th>
                  <th className="py-2 px-2 font-medium">Assignee</th>
                  <th className="py-2 pr-4 pl-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0DB] text-xs text-[#111111]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-[#6B6667]">
                      Loading support tickets from backend...
                    </td>
                  </tr>
                ) : filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10">
                      <EmptyState
                        title="No support tickets match filters"
                        description="Try modifying search keywords or clearing active filters."
                        actionLabel="Clear Filters"
                        onAction={clearFilters}
                        icon="support_agent"
                      />
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((tick) => {
                    const isSelected = selectedTicket?.id === tick.id;

                    return (
                      <tr
                        key={tick.id}
                        onClick={() => setSelectedTicket(tick)}
                        className={`h-12 cursor-pointer transition-colors border-b border-[#E4E0DB] ${
                          isSelected
                            ? "bg-[#FFF0E8] border-l-2 border-l-[#FF5A1F]"
                            : "hover:bg-[#F7F7F5]/50"
                        }`}
                      >
                        <td className="py-2 pl-4 pr-2">
                          <div className="font-mono font-medium text-[#FF5A1F]">{tick.id}</div>
                          <span className="text-[10px] text-[#6B6667]">{tick.timeAgo}</span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-[#111111] truncate max-w-[110px]">
                              {tick.customerName}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-[4px] text-[9px] font-semibold uppercase ${
                                tick.ticketSource === "DRIVER" || tick.driverInfo
                                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  : "bg-[#ECFDF5] text-[#20885A]"
                              }`}
                            >
                              {tick.ticketSource === "DRIVER" || tick.driverInfo ? "Driver" : "Customer"}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6B6667] truncate max-w-[140px]">
                            {tick.customerEmail || tick.customerPhone}
                          </div>
                        </td>
                        <td className="py-2 px-2 max-w-[180px]">
                          <span className="inline-block px-1.5 py-0.5 rounded-[4px] bg-[#F4F1EA] text-[#6B6667] text-[11px] truncate max-w-full">
                            {tick.category}
                          </span>
                          <div className="text-[11px] text-[#6B6667] truncate mt-0.5 font-mono">
                            {tick.orderNumber}
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <StatusBadge status={tick.status} variant="ticket" />
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex items-center text-[11px] font-medium ${
                              tick.priority === "URGENT" || tick.priority === "HIGH"
                                ? "text-[#DA1E28]"
                                : tick.priority === "MEDIUM"
                                ? "text-[#C9822E]"
                                : "text-[#6B6667]"
                            }`}
                          >
                            {tick.priority}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span className="text-xs text-[#6B6667]">
                            {tick.assignee}
                          </span>
                        </td>
                        <td className="py-2 pr-4 pl-2 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTicket(tick);
                            }}
                            className={`px-2.5 py-1 rounded-[8px] text-xs font-medium transition-colors ${
                              isSelected
                                ? "bg-[#FF5A1F] text-white"
                                : "border border-[#E4E0DB] text-[#111111] hover:bg-[#F7F7F5]"
                            }`}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Resolution Dossier Panel (5 Cols) */}
        {selectedTicket ? (
          <div className="xl:col-span-5 bg-white rounded-[10px] border border-[#E4E0DB] shadow-xs p-5 space-y-4 sticky top-20">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-[#E4E0DB]">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#111111]">Ticket Details</h2>
                  <span className="font-mono text-xs font-medium text-[#FF5A1F]">{selectedTicket.id}</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#F4F1EA] text-[11px] text-[#6B6667]">
                    {selectedTicket.category}
                  </span>
                  <StatusBadge status={selectedTicket.status} variant="ticket" />
                  <span
                    className={`px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium border ${
                      selectedTicket.priority === "HIGH"
                        ? "bg-red-50 text-[#DA1E28] border-red-200"
                        : "bg-[#F4F1EA] text-[#6B6667] border-[#E4E0DB]"
                    }`}
                  >
                    {selectedTicket.priority} Priority
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                className="text-[#6B6667] hover:text-[#111111]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Requester Identity Card */}
            <div className="p-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {selectedTicket.ticketSource === "DRIVER" || selectedTicket.driverInfo ? (
                    <Truck className="w-4 h-4 text-indigo-600 shrink-0" />
                  ) : (
                    <User className="w-4 h-4 text-[#6B6667] shrink-0" />
                  )}
                  <strong className="text-[#111111] font-medium truncate">
                    {selectedTicket.customerName}
                  </strong>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-medium shrink-0 ${
                    selectedTicket.ticketSource === "DRIVER" || selectedTicket.driverInfo
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                      : "bg-[#ECFDF5] text-[#20885A]"
                  }`}
                >
                  {selectedTicket.customerTier}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[#6B6667] text-[11px] pt-1.5 border-t border-[#E4E0DB]">
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  <span className="font-mono text-[#111111]">{selectedTicket.customerPhone || "—"}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span className="truncate text-[#111111]">{selectedTicket.location}</span>
                </div>
              </div>
              {selectedTicket.driverInfo && (
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1.5 border-t border-[#E4E0DB] text-[#6B6667]">
                  <div>
                    Vehicle:{" "}
                    <strong className="text-[#111111] font-medium">
                      {selectedTicket.driverInfo.vehicleType || "—"}
                      {selectedTicket.driverInfo.vehicleNumber
                        ? ` (${selectedTicket.driverInfo.vehicleNumber})`
                        : ""}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>
                      KYC:{" "}
                      <strong className="text-[#111111] font-medium">
                        {selectedTicket.driverInfo.kycStatus || "PENDING"}
                      </strong>
                    </span>
                    <Link
                      href={`/admin/delivery-partners/${selectedTicket.driverInfo.id}`}
                      className="text-[#FF5A1F] font-medium hover:underline"
                    >
                      Driver Profile →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Assignee Controls */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-[8px] bg-white border border-[#E4E0DB] text-xs">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B6667]">
                <UserCheck className="w-3.5 h-3.5 text-[#6B6667]" />
                <span>Assigned Agent</span>
              </span>
              <div className="min-w-[160px]">
                <CustomSelect
                  value={selectedTicket.assignee || "Unassigned"}
                  onChange={(val) => {
                    if (!updatingAssignee) void handleAssignAgent(val);
                  }}
                  ariaLabel="Assign ticket to support agent"
                  options={[
                    { value: "Unassigned", label: "Unassigned" },
                    ...Array.from(
                      new Set([
                        ...assigneeOptions,
                        ...(selectedTicket.assignee && selectedTicket.assignee !== "Unassigned"
                          ? [selectedTicket.assignee]
                          : []),
                      ])
                    ).map((name) => ({ value: name, label: name })),
                  ]}
                />
              </div>
            </div>

            {/* Associated Order Context */}
            <div className="p-3 rounded-[8px] bg-white border border-[#E4E0DB] space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#6B6667]">
                <span className="font-medium text-[11px]">Associated Order</span>
                {selectedTicket.orderNumber ? (
                  <Link
                    href={`/admin/orders/${selectedTicket.orderNumber.replace("#", "")}`}
                    className="font-mono font-medium text-[#FF5A1F] hover:underline"
                  >
                    {selectedTicket.orderNumber}
                  </Link>
                ) : (
                  <span className="font-mono text-[#6B6667]">General Inquiry</span>
                )}
              </div>
              <div className="flex justify-between items-baseline">
                <p className="font-medium text-[#111111] text-xs leading-snug">
                  {selectedTicket.orderProductSummary || selectedTicket.subject}
                </p>
                {Number(selectedTicket.orderAmount || 0) > 0 && (
                  <span className="font-mono font-medium text-[#111111] ml-2 shrink-0">
                    {formatINR(selectedTicket.orderAmount)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#6B6667] flex items-center gap-3 pt-1 border-t border-[#E4E0DB]">
                <span>Status: <strong className="text-[#111111] font-medium">{selectedTicket.orderDeliveryStatus || "N/A"}</strong></span>
              </div>
            </div>

            {/* Issue Description */}
            <div className="space-y-1 text-xs">
              <span className="font-medium text-[#6B6667] text-[11px]">
                Issue Description
              </span>
              <div className="p-3 bg-[#F7F7F5] rounded-[8px] border border-[#E4E0DB] text-[#111111] leading-relaxed italic">
                &ldquo;{selectedTicket.description || selectedTicket.subject}&rdquo;
              </div>
            </div>

            {/* Ticket Attachments */}
            {Array.isArray(selectedTicket.attachments) && selectedTicket.attachments.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <span className="font-medium text-[#6B6667] text-[11px] inline-flex items-center gap-1">
                  <Paperclip className="w-3 h-3" />
                  <span>Attachments ({selectedTicket.attachments.length})</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedTicket.attachments.map((att, idx) => (
                    <a
                      key={`${att.url}-${idx}`}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] border border-[#E4E0DB] bg-[#F7F7F5] hover:bg-[#FFF0E8] text-[11px] text-[#111111]"
                    >
                      {att.mediaType === "image" && att.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={att.url}
                          alt={att.name || "Attachment"}
                          className="w-7 h-7 rounded object-cover border border-[#E4E0DB]"
                        />
                      ) : null}
                      <span className="truncate max-w-[140px]">{att.name || `Attachment ${idx + 1}`}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Resolution Actions */}
            <div className="p-3 bg-[#F7F7F5] rounded-[8px] border border-[#E4E0DB] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#6B6667] text-[11px]">
                  Status Progression
                </span>
                <span className="font-mono text-xs font-medium text-[#111111]">
                  {selectedTicket.status}
                </span>
              </div>

              {selectedTicket.status !== "CLOSED" && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#6B6667]">
                    {selectedTicket.ticketSource === "DRIVER" || selectedTicket.driverInfo
                      ? "Reply / Resolution Remarks (Visible to Driver)"
                      : "Reply / Resolution Remarks (Visible to Customer)"}
                  </label>
                  <textarea
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    rows={2}
                    placeholder="Add internal resolution note or customer reply..."
                    className="w-full p-2.5 rounded-[8px] border border-[#E4E0DB] bg-white text-xs text-[#111111] focus:outline-none focus:border-[#FF5A1F] placeholder:text-[#6B6667]"
                  />
                </div>
              )}

              {selectedTicket.resolutionRemarks && (
                <div className="p-2.5 rounded-[6px] bg-white border border-[#E4E0DB] text-[11px] text-[#111111]">
                  <span className="font-medium text-[#6B6667] block mb-0.5">
                    Saved Resolution Remarks:
                  </span>
                  <span>{selectedTicket.resolutionRemarks}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedTicket.status !== "CLOSED" && (
                  <button
                    onClick={() =>
                      handleTransition(
                        selectedTicket.status === "OPEN" ? "IN_PROGRESS" : selectedTicket.status,
                        true
                      )
                    }
                    className="h-8 px-3.5 rounded-[8px] border border-[#E4E0DB] bg-white text-[#111111] font-medium text-xs hover:bg-[#F7F7F5] transition-colors shadow-xs"
                  >
                    Send Reply
                  </button>
                )}

                {selectedTicket.status === "OPEN" && (
                  <button
                    onClick={() => handleTransition("IN_PROGRESS")}
                    className="h-8 px-3.5 rounded-[8px] bg-[#FF5A1F] text-white font-medium text-xs hover:bg-[#D94B17] transition-colors shadow-xs"
                  >
                    Start Progress
                  </button>
                )}

                {(selectedTicket.status === "OPEN" || selectedTicket.status === "IN_PROGRESS") && (
                  <button
                    onClick={() => handleTransition("RESOLVED")}
                    className="h-8 px-3.5 rounded-[8px] bg-[#20885A] text-white font-medium text-xs hover:bg-[#1b734c] transition-colors shadow-xs"
                  >
                    Mark as Resolved
                  </button>
                )}

                {selectedTicket.status !== "CLOSED" && (
                  <button
                    onClick={() => handleTransition("CLOSED")}
                    className="h-8 px-3.5 rounded-[8px] bg-[#111111] text-white font-medium text-xs hover:bg-[#333333] transition-colors shadow-xs"
                  >
                    Close Ticket
                  </button>
                )}

                {selectedTicket.status === "RESOLVED" && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#20885A] font-medium bg-[#ECFDF5] px-2.5 py-1 rounded-[6px] border border-[#A7F3D0]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {selectedTicket.resolvedAt ? `Resolved ${selectedTicket.resolvedAt}` : "Resolved"}
                  </span>
                )}

                {selectedTicket.status === "CLOSED" && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#6B6667] font-medium bg-white px-2.5 py-1 rounded-[6px] border border-[#E4E0DB]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {selectedTicket.resolvedAt ? `Closed ${selectedTicket.resolvedAt}` : "Closed"}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="xl:col-span-5 bg-white rounded-[10px] border border-[#E4E0DB] p-8 text-center text-[#6B6667]">
            <FileText className="w-8 h-8 text-[#6B6667] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#111111]">Select a support ticket</p>
            <p className="text-xs text-[#6B6667] mt-1">Click any ticket in the queue to inspect details.</p>
          </div>
        )}
      </section>
    </div>
  );
}
