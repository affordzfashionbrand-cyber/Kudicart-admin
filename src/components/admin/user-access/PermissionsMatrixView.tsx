"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Shield,
  Save,
  CheckCircle2,
  AlertTriangle,
  Lock,
  CheckSquare,
  Square,
} from "lucide-react";
import { PermissionActionKey, PermissionGroupSpec } from "@/types/user-access";
import { api } from "@/lib/api";

interface RoleSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  isSystemProtected: boolean;
}

export function PermissionsMatrixView() {
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [modules, setModules] = useState<PermissionGroupSpec[]>([]);
  const [matrix, setMatrix] = useState<Record<string, Record<string, PermissionActionKey[]>>>({});
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadPermissions = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await api.userAccess.listPermissions();
      const fetchedRoles = Array.isArray(res?.roles) ? res.roles : [];
      const fetchedModules = Array.isArray(res?.modules) ? res.modules : [];
      const fetchedMatrix =
        res?.data && typeof res.data === "object"
          ? (res.data as Record<string, Record<string, PermissionActionKey[]>>)
          : {};

      setRoles(fetchedRoles);
      setModules(fetchedModules);
      setMatrix(fetchedMatrix);

      if (fetchedRoles.length > 0) {
        const requestedId =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("roleId")
            : null;
        const matched = requestedId
          ? fetchedRoles.find((r) => r.id === requestedId || r.slug === requestedId)
          : null;
        setSelectedRoleId((prev) =>
          matched
            ? matched.id
            : prev && fetchedRoles.some((r) => r.id === prev)
              ? prev
              : fetchedRoles[0].id
        );
      }
    } catch (err: unknown) {
      setApiError(
        err instanceof Error ? err.message : "Failed to load dynamic permissions matrix."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPermissions();
  }, [loadPermissions]);

  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const isSuperAdmin = activeRole?.slug === "super-admin" || activeRole?.name === "Super Admin";
  const currentPerms = useMemo(
    () => (selectedRoleId ? matrix[selectedRoleId] || {} : {}),
    [matrix, selectedRoleId]
  );

  const toggleAction = (moduleId: string, actionKey: PermissionActionKey) => {
    if (!selectedRoleId) return;
    if (isSuperAdmin && (moduleId === "roles_permissions" || moduleId === "settings")) {
      return;
    }

    setMatrix((prev) => {
      const roleMap = { ...(prev[selectedRoleId] || {}) };
      const existing = Array.isArray(roleMap[moduleId]) ? [...roleMap[moduleId]] : [];
      const idx = existing.indexOf(actionKey);
      if (idx >= 0) {
        existing.splice(idx, 1);
      } else {
        existing.push(actionKey);
      }
      if (existing.length > 0) {
        roleMap[moduleId] = existing;
      } else {
        delete roleMap[moduleId];
      }
      return {
        ...prev,
        [selectedRoleId]: roleMap,
      };
    });
  };

  const toggleWholeModule = (
    moduleId: string,
    allActions: PermissionActionKey[]
  ) => {
    if (!selectedRoleId) return;
    if (isSuperAdmin && (moduleId === "roles_permissions" || moduleId === "settings")) {
      return;
    }
    const existing = currentPerms[moduleId] || [];
    const hasAll = allActions.every((a) => existing.includes(a));
    setMatrix((prev) => {
      const roleMap = { ...(prev[selectedRoleId] || {}) };
      if (hasAll) {
        delete roleMap[moduleId];
      } else {
        roleMap[moduleId] = [...allActions];
      }
      return {
        ...prev,
        [selectedRoleId]: roleMap,
      };
    });
  };

  const handleSave = async () => {
    if (!selectedRoleId || !activeRole) return;
    setSaving(true);
    try {
      const res = await api.userAccess.updatePermissions({
        roleId: selectedRoleId,
        permissions: matrix[selectedRoleId] || {},
      });
      if (res?.permissions) {
        setMatrix((prev) => ({
          ...prev,
          [selectedRoleId]: res.permissions,
        }));
      }
      showToast(`Permissions saved for '${activeRole.name}'.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to save permissions.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-10 text-center text-xs text-[#6B6667]">
        Loading dynamic permission matrix from PostgreSQL...
      </div>
    );
  }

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

      {apiError && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-[8px] text-xs">
          {apiError}
        </div>
      )}

      {/* Role Picker Header */}
      <div className="bg-white border border-[#E4E0DB] rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {roles.map((r) => {
            const active = r.id === selectedRoleId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`h-8 px-3 rounded-[8px] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? "bg-[#111111] text-white border-[#111111]"
                    : "bg-[#F7F7F5] text-[#111111] border-[#E4E0DB] hover:bg-white"
                }`}
              >
                <Shield className={`w-3.5 h-3.5 ${active ? "text-[#FF5A1F]" : "text-[#6B6667]"}`} />
                <span>{r.name}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !selectedRoleId}
          className="h-9 px-4 rounded-[8px] bg-[#FF5A1F] hover:bg-[#D94B17] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? "Saving Matrix..." : "Save Permissions"}</span>
        </button>
      </div>

      {isSuperAdmin && (
        <div className="p-3 rounded-[8px] bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#B45309] flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            <strong>Super Admin Lockout Guard:</strong> Roles &amp; Permissions and Settings governance cannot be revoked from Super Admin.
          </span>
        </div>
      )}

      {/* Grouped Matrix */}
      <div className="space-y-4">
        {modules.map((group) => (
          <div
            key={group.groupName}
            className="bg-white border border-[#E4E0DB] rounded-[10px] overflow-hidden shadow-2xs"
          >
            <div className="px-4 py-2.5 bg-[#F7F7F5] border-b border-[#E4E0DB] text-xs font-semibold text-[#111111]">
              {group.groupName}
            </div>
            <div className="divide-y divide-[#E4E0DB]">
              {group.modules.map((mod) => {
                const modActions = currentPerms[mod.moduleId] || [];
                const allKeys = mod.supportedActions.map((a) => a.key);
                const hasAll = allKeys.length > 0 && allKeys.every((k) => modActions.includes(k));
                const locked =
                  isSuperAdmin &&
                  (mod.moduleId === "roles_permissions" || mod.moduleId === "settings");

                return (
                  <div
                    key={mod.moduleId}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#F7F7F5]/40"
                  >
                    <div className="space-y-0.5 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#111111]">
                          {mod.moduleName}
                        </span>
                        <span className="text-[10px] font-mono text-[#6B6667]">
                          {mod.moduleId}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B6667]">{mod.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => toggleWholeModule(mod.moduleId, allKeys)}
                        className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-[11px] font-medium text-[#6B6667] inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        {hasAll ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#FF5A1F]" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                        <span>All</span>
                      </button>

                      {mod.supportedActions.map((act) => {
                        const checked = modActions.includes(act.key);
                        return (
                          <label
                            key={act.key}
                            className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer select-none transition-colors ${
                              checked
                                ? "bg-[#FFF0E8] border-[#FF5A1F]/40 text-[#D94B17]"
                                : "bg-[#F7F7F5] border-[#E4E0DB] text-[#6B6667] hover:bg-white"
                            } ${locked ? "opacity-60 cursor-not-allowed" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={locked}
                              onChange={() => toggleAction(mod.moduleId, act.key)}
                              className="accent-[#FF5A1F]"
                            />
                            <span>{act.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
