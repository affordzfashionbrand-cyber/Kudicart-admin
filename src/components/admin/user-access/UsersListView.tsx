"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  UserPlus,
  X,
  CheckCircle2,
  Shield,
  Eye,
  Edit2,
  Lock,
  Building2,
  Store,
  AlertTriangle,
  Copy,
  Ban,
  Check,
} from "lucide-react";
import { AdminRoleDefinition, AdminUserAccount } from "@/types/user-access";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/SearchInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { api } from "@/lib/api";
import { ADMIN_LIMITS, isValidEmail } from "@/lib/validation";

export function UsersListView() {
  const [users, setUsers] = useState<AdminUserAccount[]>([]);
  const [roles, setRoles] = useState<AdminRoleDefinition[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [accountTypeFilter, setAccountTypeFilter] = useState<"ALL" | "EMPLOYEE" | "VENDOR">("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedUser, setSelectedUser] = useState<AdminUserAccount | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editRoleUser, setEditRoleUser] = useState<AdminUserAccount | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<string>("");
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [createdPasswordBanner, setCreatedPasswordBanner] = useState<{
    email: string;
    password: string;
  } | null>(null);

  // Add Employee form state
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<string>("Marketplace Operations");
  const [newDepartment, setNewDepartment] = useState("Marketplace Operations");
  const [submitting, setSubmitting] = useState(false);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.userAccess.listUsers({
          ...(accountTypeFilter !== "ALL" ? { accountType: accountTypeFilter } : {}),
          ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
          ...(roleFilter !== "ALL" ? { role: roleFilter } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        }),
        api.userAccess.listRoles().catch(() => ({ data: [] })),
      ]);
      setUsers(Array.isArray(usersRes?.data) ? usersRes.data : []);
      const roleRows = Array.isArray(rolesRes?.data) ? rolesRes.data : [];
      setRoles(roleRows);
      if (roleRows.length > 0) {
        setNewRole((prev) =>
          roleRows.some((r: AdminRoleDefinition) => r.name === prev) ? prev : roleRows[0].name
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to load users from backend.";
      setUsers([]);
      setApiError(message);
    } finally {
      setLoading(false);
    }
  }, [accountTypeFilter, debouncedSearch, roleFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const roleNames = useMemo(() => {
    const names = roles.map((r) => r.name);
    for (const u of users) {
      if (u.role && !names.includes(u.role)) names.push(u.role);
    }
    return names;
  }, [roles, users]);

  const clearFilters = () => {
    setAccountTypeFilter("ALL");
    setSearchTerm("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || newName.trim().length < 2) {
      showToast("Full name must be at least 2 characters.", "error");
      return;
    }
    if (newName.trim().length > ADMIN_LIMITS.NAME_MAX) {
      showToast(`Full name cannot exceed ${ADMIN_LIMITS.NAME_MAX} characters.`, "error");
      return;
    }
    if (!isValidEmail(newEmail)) {
      showToast("Please enter a valid work email address.", "error");
      return;
    }
    if (newPassword.trim() && newPassword.trim().length < ADMIN_LIMITS.ADMIN_PASSWORD_MIN) {
      showToast(`Login password must be at least ${ADMIN_LIMITS.ADMIN_PASSWORD_MIN} characters.`, "error");
      return;
    }
    setSubmitting(true);
    try {
      const selectedRoleObj = roles.find((r) => r.name === newRole);
      const res = await api.userAccess.inviteUser({
        name: newName.trim(),
        email: newEmail.trim(),
        role: newRole,
        ...(selectedRoleObj?.id ? { roleId: selectedRoleObj.id } : {}),
        ...(newPassword.trim() ? { password: newPassword.trim() } : {}),
        department: newDepartment.trim() || "Marketplace Operations",
      });
      if (res?.temporaryPassword) {
        setCreatedPasswordBanner({
          email: newEmail.trim().toLowerCase(),
          password: res.temporaryPassword,
        });
      }
      setIsAddOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      showToast(res?.message || `Created account for ${newEmail.trim()}.`);
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to create user account.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRoleUser || !selectedNewRole) return;
    const target = editRoleUser;
    const matchedRole = roles.find((r) => r.name === selectedNewRole);
    setEditRoleUser(null);
    try {
      await api.userAccess.updateRole(target.id, {
        role: selectedNewRole,
        ...(matchedRole?.id ? { roleId: matchedRole.id } : {}),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, role: selectedNewRole } : u))
      );
      showToast(`Updated role for ${target.name} to ${selectedNewRole}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to update user role.", "error");
    }
  };

  const handleToggleStatus = async (user: AdminUserAccount) => {
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      await api.userAccess.updateRole(user.id, { status: nextStatus });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
      );
      showToast(
        `${user.name} is now ${nextStatus === "ACTIVE" ? "Active" : "Suspended"}.`
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to update status.", "error");
    }
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed top-20 right-8 z-50 px-4 py-3 rounded-[8px] shadow-lg border flex items-center gap-2.5 text-xs font-medium ${
            toast.type === "error"
              ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
              : "bg-[#ECFDF5] border-[#A7F3D0] text-[#20885A]"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {createdPasswordBanner && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-semibold text-[#111111]">
              One-Time Credentials Created for {createdPasswordBanner.email}
            </p>
            <p className="text-[#6B6667] mt-0.5">
              Copy this generated temporary password now. It will not be shown again:{" "}
              <span className="font-mono font-bold text-[#111111]">
                {createdPasswordBanner.password}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(createdPasswordBanner.password);
                showToast("Password copied to clipboard.");
              }}
              className="h-8 px-3 rounded-[6px] bg-white border border-[#A7F3D0] text-[#111111] font-medium inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Password</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatedPasswordBanner(null)}
              className="h-8 px-2 text-[#6B6667] hover:text-[#111111]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Account Type Tabs + Filter Bar */}
      <div className="bg-white p-3.5 rounded-[10px] border border-[#E4E0DB] space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "ALL", label: "All Accounts" },
                { id: "EMPLOYEE", label: "Admin Employees" },
                { id: "VENDOR", label: "Vendor Partners" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAccountTypeFilter(tab.id)}
                className={`h-8 px-3 rounded-[8px] border text-xs font-medium transition-colors ${
                  accountTypeFilter === tab.id
                    ? "bg-[#111111] text-white border-[#111111]"
                    : "bg-[#F7F7F5] text-[#111111] border-[#E4E0DB] hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="h-9 px-3.5 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Employee User</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search by name, email, boutique, or role..."
            className="w-full sm:w-72"
          />

          <CustomSelect
            value={roleFilter}
            onChange={setRoleFilter}
            ariaLabel="Filter users by role"
            options={[
              { value: "ALL", label: "All Roles" },
              ...roleNames.map((r) => ({ value: r, label: r })),
            ]}
          />

          <CustomSelect
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter users by status"
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "ACTIVE", label: "Active" },
              { value: "SUSPENDED", label: "Suspended" },
              { value: "INACTIVE", label: "Inactive" },
            ]}
          />

          {(accountTypeFilter !== "ALL" ||
            searchTerm ||
            roleFilter !== "ALL" ||
            statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-[#6B6667] hover:text-[#FF5A1F] ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {apiError && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-[8px] text-xs flex items-center justify-between">
          <span>{apiError}</span>
          <button onClick={() => void loadData()} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-[10px] border border-[#E4E0DB] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="h-10 bg-[#F7F7F5] border-b border-[#E4E0DB] text-[#6B6667] text-xs font-medium">
                <th className="py-2 pl-4 pr-3 font-medium">User / Account</th>
                <th className="py-2 px-3 font-medium">Type</th>
                <th className="py-2 px-3 font-medium">Assigned Role</th>
                <th className="py-2 px-3 font-medium">Department / Boutique</th>
                <th className="py-2 px-3 font-medium">Status</th>
                <th className="py-2 pr-4 pl-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E0DB] text-xs text-[#111111]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#6B6667]">
                    Loading users from database...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10">
                    <EmptyState
                      title="No user accounts found"
                      description="Add an Admin Employee or onboard a Vendor Boutique to assign RBAC roles."
                      actionLabel="Clear Filters"
                      onAction={clearFilters}
                      icon="group"
                    />
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isVendor = user.accountType === "VENDOR";
                  const isActive = user.status === "ACTIVE";
                  return (
                    <tr key={user.id} className="h-14 hover:bg-[#F7F7F5]/60">
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#111111] text-white flex items-center justify-center text-[11px] font-semibold shrink-0">
                            {user.avatarInitials || "US"}
                          </div>
                          <div>
                            <div className="font-medium text-[#111111]">{user.name}</div>
                            <div className="text-[11px] text-[#6B6667] font-mono">
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[10px] font-semibold border ${
                            isVendor
                              ? "bg-[#FFF0E8] text-[#D94B17] border-[#FF5A1F]/25"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {isVendor ? (
                            <Store className="w-3 h-3" />
                          ) : (
                            <Building2 className="w-3 h-3" />
                          )}
                          <span>{isVendor ? "Vendor" : "Employee"}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#F4F1EA] text-[#111111] font-medium text-[11px] border border-[#E4E0DB]">
                          <Shield className="w-3 h-3 text-[#FF5A1F]" />
                          <span>{user.role}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#6B6667]">
                        {user.storeName ? (
                          <span className="font-medium text-[#111111]">{user.storeName}</span>
                        ) : (
                          user.department || "Marketplace Operations"
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium border ${
                            isActive
                              ? "bg-[#ECFDF5] text-[#20885A] border-[#A7F3D0]"
                              : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditRoleUser(user);
                              setSelectedNewRole(user.role);
                            }}
                            className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#111111]"
                          >
                            Edit Role
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(user)}
                            className={`h-7 px-2.5 rounded-[6px] border text-xs font-medium inline-flex items-center gap-1 ${
                              isActive
                                ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                                : "border-[#A7F3D0] bg-[#ECFDF5] text-[#20885A] hover:bg-[#D1FAE5]"
                            }`}
                          >
                            {isActive ? <Ban className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                            <span>{isActive ? "Suspend" : "Activate"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedUser(user)}
                            className="h-7 px-2.5 rounded-[6px] bg-white border border-[#E4E0DB] hover:bg-[#F7F7F5] text-xs font-medium text-[#111111] inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#6B6667]" />
                            <span>Details</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 space-y-4 border border-[#E4E0DB] shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
              <div>
                <h3 className="text-[15px] font-semibold text-[#111111]">{selectedUser.name}</h3>
                <span className="text-[11px] font-mono text-[#6B6667]">{selectedUser.email}</span>
              </div>
              <button onClick={() => setSelectedUser(null)} className="text-[#6B6667] hover:text-[#111111]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#6B6667]">Account Type:</span>
                <span className="font-medium text-[#111111]">
                  {selectedUser.accountType === "VENDOR" ? "Vendor Partner" : "Admin Employee"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B6667]">Assigned Role:</span>
                <span className="font-semibold text-[#111111]">{selectedUser.role}</span>
              </div>
              {selectedUser.storeName && (
                <div className="flex justify-between">
                  <span className="text-[#6B6667]">Boutique / Store:</span>
                  <span className="font-medium text-[#111111]">{selectedUser.storeName}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6B6667]">Department:</span>
                <span className="text-[#111111]">{selectedUser.department}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B6667]">Status:</span>
                <span className="font-semibold text-[#111111]">{selectedUser.status}</span>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#111111]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Role Modal */}
      {editRoleUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 space-y-4 border border-[#E4E0DB] shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-[#FF5A1F]" />
                <h3 className="text-[15px] font-semibold text-[#111111]">Change Account Role</h3>
              </div>
              <button onClick={() => setEditRoleUser(null)} className="text-[#6B6667] hover:text-[#111111]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRoleUpdate} className="space-y-4">
              <p className="text-xs text-[#6B6667]">
                Select the dynamic permission role to assign to{" "}
                <strong className="text-[#111111]">{editRoleUser.name}</strong> ({editRoleUser.email}):
              </p>
              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1 uppercase">
                  Role Template
                </label>
                <select
                  value={selectedNewRole}
                  onChange={(e) => setSelectedNewRole(e.target.value)}
                  className="w-full h-[38px] px-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-xs text-[#111111]"
                >
                  {roleNames.map((roleName) => (
                    <option key={roleName} value={roleName}>
                      {roleName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E0DB]">
                <button
                  type="button"
                  onClick={() => setEditRoleUser(null)}
                  className="px-4 py-2 border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#6B6667]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#FF5A1F] hover:bg-[#D94B17] text-white rounded-[8px] text-xs font-medium"
                >
                  Save Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Employee User Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 space-y-4 border border-[#E4E0DB] shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#FF5A1F]" />
                <h3 className="text-[15px] font-semibold text-[#111111]">Add Employee Account</h3>
              </div>
              <button onClick={() => setIsAddOpen(false)} className="text-[#6B6667] hover:text-[#111111]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1 uppercase">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Priya Menon"
                  className="w-full h-[38px] px-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1 uppercase">
                  Work Email Address
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. ops.lead@kudicart.com"
                  className="w-full h-[38px] px-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1 uppercase flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Login Password (Optional — Auto-generated if empty)</span>
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars, include letter + number/symbol"
                  className="w-full h-[38px] px-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111] focus:bg-white focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6B6667] font-medium mb-1 uppercase">
                    Assigned Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full h-[38px] px-2.5 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111]"
                  >
                    {roleNames.map((roleName) => (
                      <option key={roleName} value={roleName}>
                        {roleName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#6B6667] font-medium mb-1 uppercase">
                    Department
                  </label>
                  <input
                    type="text"
                    value={newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    className="w-full h-[38px] px-2.5 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E0DB]">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#6B6667]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#FF5A1F] hover:bg-[#D94B17] text-white rounded-[8px] text-xs font-medium disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
