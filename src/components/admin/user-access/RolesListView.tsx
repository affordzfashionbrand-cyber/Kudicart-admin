"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  Plus,
  Edit2,
  Trash2,
  Users,
  SlidersHorizontal,
  Lock,
  X,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { AdminRoleDefinition } from "@/types/user-access";
import { api } from "@/lib/api";
import { ADMIN_LIMITS } from "@/lib/validation";

export function RolesListView() {
  const [roles, setRoles] = useState<AdminRoleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<AdminRoleDefinition | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await api.userAccess.listRoles();
      setRoles(Array.isArray(res?.data) ? res.data : []);
    } catch (err: unknown) {
      setRoles([]);
      setApiError(err instanceof Error ? err.message : "Failed to load roles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const openCreate = () => {
    setEditingRole(null);
    setNameInput("");
    setDescInput("");
    setModalOpen(true);
  };

  const openEdit = (role: AdminRoleDefinition) => {
    setEditingRole(role);
    setNameInput(role.name);
    setDescInput(role.description || "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || nameInput.trim().length < 2) {
      showToast("Role name must be at least 2 characters.", "error");
      return;
    }
    if (nameInput.trim().length > ADMIN_LIMITS.SHORT_TEXT_MAX) {
      showToast(`Role name cannot exceed ${ADMIN_LIMITS.SHORT_TEXT_MAX} characters.`, "error");
      return;
    }
    if (descInput.trim().length > ADMIN_LIMITS.NOTE_MAX) {
      showToast(`Description cannot exceed ${ADMIN_LIMITS.NOTE_MAX} characters.`, "error");
      return;
    }
    setSubmitting(true);
    try {
      if (editingRole) {
        await api.userAccess.updateRoleDef(editingRole.id, {
          ...(editingRole.isSystemProtected ? {} : { name: nameInput.trim() }),
          description: descInput.trim(),
        });
        showToast(`Role '${editingRole.name}' updated.`);
      } else {
        await api.userAccess.createRole({
          name: nameInput.trim(),
          description: descInput.trim(),
        });
        showToast(`Custom role '${nameInput.trim()}' created.`);
      }
      setModalOpen(false);
      await loadRoles();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to save role.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (role: AdminRoleDefinition) => {
    if (role.isSystemProtected) return;
    try {
      await api.userAccess.deleteRole(role.id);
      showToast(`Deleted role '${role.name}'.`);
      await loadRoles();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to delete role.", "error");
    }
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed top-20 right-8 z-50 px-4 py-3 rounded-[8px] shadow-lg border flex items-center gap-2 text-xs font-medium ${
            toast.type === "error"
              ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
              : "bg-[#ECFDF5] border-[#A7F3D0] text-[#20885A]"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-[10px] border border-[#E4E0DB] shadow-2xs">
        <div>
          <h2 className="text-sm font-semibold text-[#111111]">Dynamic Access Roles</h2>
          <p className="text-xs text-[#6B6667]">
            Create custom staff or vendor roles and bind granular module permissions in PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-9 px-3.5 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Custom Role</span>
        </button>
      </div>

      {apiError && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-[8px] text-xs">
          {apiError}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-10 text-center text-xs text-[#6B6667]">
          Loading dynamic roles...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((role) => (
            <div
              key={role.id}
              className="bg-white border border-[#E4E0DB] rounded-[10px] p-5 flex flex-col justify-between gap-4 shadow-2xs hover:border-[#FF5A1F]/40 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-[8px] bg-[#FFF0E8] text-[#FF5A1F] flex items-center justify-center">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#111111]">{role.name}</h3>
                      <span className="text-[10px] font-mono text-[#6B6667]">
                        {role.slug || role.id}
                      </span>
                    </div>
                  </div>
                  {role.isSystemProtected ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#F4F1EA] text-[#6B6667] text-[10px] font-medium border border-[#E4E0DB]">
                      <Lock className="w-2.5 h-2.5" />
                      <span>System</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-[4px] bg-blue-50 text-blue-700 text-[10px] font-medium border border-blue-200">
                      Custom
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#6B6667] leading-relaxed min-h-[36px]">
                  {role.description || "Custom access profile configured for operations or partners."}
                </p>

                <div className="flex items-center gap-4 pt-2 border-t border-[#E4E0DB] text-[11px] text-[#6B6667]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#111111]" />
                    <strong className="text-[#111111]">{role.assignedUsersCount}</strong> users
                  </span>
                  <span>
                    <strong className="text-[#111111]">{role.enabledModulesCount}</strong> /{" "}
                    {role.totalModulesCount} modules
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E0DB]">
                <Link
                  href={`/admin/user-access/permissions?roleId=${encodeURIComponent(role.id)}`}
                  className="h-8 px-3 rounded-[6px] bg-[#111111] hover:bg-[#2a2a2a] text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Permissions</span>
                </Link>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(role)}
                    aria-label={`Edit ${role.name}`}
                    className="h-8 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-[#111111]"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {!role.isSystemProtected && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(role)}
                      aria-label={`Delete ${role.name}`}
                      className="h-8 px-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 space-y-4 border border-[#E4E0DB] shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E0DB]">
              <h3 className="text-[15px] font-semibold text-[#111111]">
                {editingRole ? `Edit Role: ${editingRole.name}` : "Create Custom Role"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#6B6667] hover:text-[#111111]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-[#6B6667] mb-1 uppercase">
                  Role Name
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingRole?.isSystemProtected)}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Regional Hub Lead"
                  className="w-full h-9 px-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#6B6667] mb-1 uppercase">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder="Describe what responsibilities this role holds..."
                  className="w-full p-2.5 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-[#111111]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E0DB]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#6B6667]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#FF5A1F] hover:bg-[#D94B17] text-white rounded-[8px] text-xs font-medium disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingRole ? "Update Role" : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
