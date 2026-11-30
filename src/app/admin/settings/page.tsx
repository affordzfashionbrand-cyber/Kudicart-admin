"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Shield,
  Lock,
  User,
  Fingerprint,
  Building2,
  RefreshCw,
  LogOut,
  Key,
  CheckCircle2,
  X,
  Info,
  AlertCircle,
  Clock,
  Monitor,
} from "lucide-react";
import {
  AdminAccountProfile,
  ActiveSessionDetails,
  AdminSessionHistoryItem,
} from "@/types/settings";
import { api, getStoredProfile, clearAuthToken, setAuthToken } from "@/lib/api";

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.slice(0, 2) || "AD").toUpperCase();
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return String(iso);
  }
}

export default function AdminSettingsPage() {
  const [profile, setProfile] = useState<AdminAccountProfile>({
    displayName: "Administrator",
    email: "—",
    staffId: "—",
    role: "ADMIN",
    assignedTerminal: "Central Ops HQ",
    accessLevel: "ADMIN",
    assignedPermissions: "Database-Verified RBAC",
    verified: true,
  });
  const [sessionInfo, setSessionInfo] = useState<ActiveSessionDetails>({
    channelStatus: "Active & Encrypted",
    authProvider: "Session Auth",
    ipAddress: "—",
    deviceLabel: "Web Browser",
    userAgent: "",
    loginAt: "",
    lastSeenAt: "",
    isActive: true,
    timestamp: "",
  });
  const [sessionHistory, setSessionHistory] = useState<AdminSessionHistoryItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState<boolean>(true);
  const [rotatingToken, setRotatingToken] = useState<boolean>(false);
  const [revokingAll, setRevokingAll] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tokenModalOpen, setTokenModalOpen] = useState<boolean>(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState<boolean>(false);

  const loadSettingsAndSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const res = await api.settings.getProfile();
      if (res?.profile) {
        setProfile((prev) => ({ ...prev, ...res.profile }));
      }
      if (res?.activeSession) {
        setSessionInfo((prev) => ({ ...prev, ...res.activeSession }));
      }
      if (Array.isArray(res?.sessionHistory)) {
        setSessionHistory(res.sessionHistory);
      }
      setProfileError(null);
    } catch (err: unknown) {
      // Fallback to /admin/auth/me if /settings/profile isn't available cleanly
      try {
        const authRes = await api.auth.getProfile();
        const raw = (authRes as unknown as Record<string, unknown>) || {};
        const data =
          raw.user && typeof raw.user === "object"
            ? (raw.user as Record<string, unknown>)
            : raw;
        if (data.email || data.id || data.name) {
          setProfile((prev) => ({
            ...prev,
            displayName: String(data.fullName || data.name || data.email || prev.displayName),
            email: String(data.email || prev.email),
            staffId: String(data.id || prev.staffId),
            role: String(data.role || prev.role),
            accessLevel: String(data.role || prev.accessLevel),
          }));
        }
      } catch {
        setProfileError(
          err instanceof Error ? err.message : "Unable to load profile and session details."
        );
      }
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    const storedUser = getStoredProfile() as Record<string, unknown> | null;
    if (storedUser) {
      setProfile((prev) => ({
        ...prev,
        displayName: String(
          storedUser.fullName || storedUser.name || storedUser.email || prev.displayName
        ),
        email: String(storedUser.email || prev.email),
        staffId: String(storedUser.id || prev.staffId),
        role: String(storedUser.role || prev.role),
        accessLevel: String(storedUser.role || prev.accessLevel),
      }));
    }
    void loadSettingsAndSessions();
  }, [loadSettingsAndSessions]);

  const handleRotateToken = async () => {
    setRotatingToken(true);
    try {
      const res = await api.settings.rotateSession();
      if (res?.token) {
        setAuthToken(res.token, true);
      }
      setTokenModalOpen(false);
      setFeedback(res?.message || "Session authentication token rotated successfully.");
      await loadSettingsAndSessions();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: unknown) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to rotate session authentication token."
      );
    } finally {
      setRotatingToken(false);
    }
  };

  const handleSignOutAll = async () => {
    setRevokingAll(true);
    try {
      await api.settings.revokeAllSessions();
    } catch {
      // Proceed to clear local session regardless
    }
    try {
      await api.auth.logout();
    } catch {
      // Clear local session regardless
    }
    clearAuthToken();
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Ignore storage clear errors
    }
    window.location.href = "/login";
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
      {/* Page Title & Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E4E0DB]">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[26px] font-semibold text-[#111111] tracking-tight">
              Settings
            </h1>
            <span className="px-2.5 py-0.5 rounded-[6px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#0043CE] text-xs font-medium">
              Administrative Configuration
            </span>
          </div>
          <p className="text-xs text-[#6B6667] mt-1">
            Manage account profile, live session controls, and login/signout security history.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto px-3 py-1.5 rounded-[8px] bg-[#F4F1EA] border border-[#E4E0DB] text-xs text-[#6B6667]">
          <Lock className="w-3.5 h-3.5 text-[#20885A]" />
          <span>
            Access Role:{" "}
            <strong className="text-[#111111] font-semibold">
              {profile.role || profile.accessLevel}
            </strong>
          </span>
        </div>
      </div>

      {profileError && (
        <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] flex items-center gap-2 text-xs text-[#B45309]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{profileError}</span>
        </div>
      )}

      {feedback && (
        <div className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] rounded-[8px] flex items-center justify-between text-xs text-[#20885A]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#20885A]" />
            <span>{feedback}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-[#20885A] hover:text-[#111111]">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* ================= SECTION A: Authenticated Account & Identity ================= */}
        <section className="bg-white rounded-[10px] border border-[#E4E0DB] overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-[#E4E0DB] flex items-center justify-between bg-[#F9F9F7]">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[6px] bg-[#F4F1EA] flex items-center justify-center text-[#111111]">
                <User className="w-4 h-4 text-[#6B6667]" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-[#111111]">Account Profile</h2>
                <p className="text-[11px] text-[#6B6667]">
                  Administrative personnel record within Central Operations
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-[4px] bg-[#F4F1EA] border border-[#E4E0DB] text-[11px] font-mono text-[#6B6667]">
              ADMIN-AUTH
            </span>
          </div>

          <div className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] mb-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#1A1C1B] text-white flex items-center justify-center text-base font-semibold border-2 border-white shadow-xs">
                  {computeInitials(profile.displayName)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[15px] font-semibold text-[#111111]">
                      {profile.displayName}
                    </span>
                    <span className="px-2 py-0.5 rounded-[4px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#20885A] text-xs font-medium">
                      Active
                    </span>
                  </div>
                  <div className="text-xs text-[#6B6667] mt-0.5">
                    {profile.role} • Central Operations
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#6B6667]">Permissions:</span>
                <span className="px-2.5 py-1 rounded-[6px] bg-white border border-[#E4E0DB] text-xs font-mono text-[#111111] font-medium">
                  {profile.assignedPermissions}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1.5 uppercase tracking-wider">
                  DISPLAY NAME
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={profile.displayName}
                    readOnly
                    className="w-full h-[38px] px-3 pr-10 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-xs text-[#111111] cursor-not-allowed select-all focus:outline-none"
                  />
                  <Lock className="w-4 h-4 absolute right-3 top-2.5 text-[#6B6667]" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1.5 uppercase tracking-wider">
                  EMAIL ADDRESS
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={profile.email}
                    readOnly
                    className="w-full h-[38px] px-3 pr-24 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-xs font-mono text-[#111111] cursor-not-allowed select-all focus:outline-none"
                  />
                  <span className="absolute right-2.5 top-2 px-2 py-0.5 rounded-[4px] bg-[#ECFDF5] text-[#20885A] text-[10px] font-medium border border-[#A7F3D0]">
                    Verified
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1.5 uppercase tracking-wider">
                  STAFF IDENTIFIER
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={profile.staffId}
                    readOnly
                    className="w-full h-[38px] px-3 pr-10 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-xs font-mono text-[#111111] font-medium cursor-not-allowed select-all focus:outline-none"
                  />
                  <Fingerprint className="w-4 h-4 absolute right-3 top-2.5 text-[#6B6667]" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#6B6667] font-medium mb-1.5 uppercase tracking-wider">
                  ASSIGNED OPERATING TERMINAL
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={profile.assignedTerminal}
                    readOnly
                    className="w-full h-[38px] px-3 pr-10 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] text-xs text-[#111111] cursor-not-allowed select-all focus:outline-none"
                  />
                  <Building2 className="w-4 h-4 absolute right-3 top-2.5 text-[#6B6667]" />
                </div>
              </div>
            </div>

            <div className="mt-5 p-3 rounded-[8px] bg-[#F7F7F5] border border-[#E4E0DB] flex items-start gap-2.5 text-xs text-[#6B6667]">
              <Info className="w-4 h-4 text-[#6B6667] shrink-0 mt-0.5" />
              <span>
                Administrative account role assignments are managed centrally under Roles &amp; Permissions.
              </span>
            </div>
          </div>
        </section>

        {/* ================= SECTION C: Detailed Session Controls ================= */}
        <section className="bg-white rounded-[10px] border border-[#E4E0DB] overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-[#E4E0DB] flex flex-wrap items-center justify-between gap-2 bg-[#F9F9F7]">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[6px] bg-[#F4F1EA] flex items-center justify-center text-[#111111]">
                <Shield className="w-4 h-4 text-[#6B6667]" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-[#111111]">
                  Session Controls &amp; Login History
                </h2>
                <p className="text-[11px] text-[#6B6667]">
                  Real-time session metadata, IP tracking, sign-in/sign-out history, and token rotation
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadSettingsAndSessions()}
                disabled={loadingSessions}
                className="h-7 px-2.5 rounded-[6px] border border-[#E4E0DB] bg-white hover:bg-[#F7F7F5] text-[11px] font-medium text-[#111111] inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${loadingSessions ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              <span className="px-2.5 py-0.5 rounded-[4px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#20885A] text-xs font-medium">
                {sessionInfo.isActive ? "Session Active" : "Session Inactive"}
              </span>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Active Session Details */}
            <div>
              <div className="text-[11px] font-medium text-[#6B6667] uppercase tracking-wider mb-2">
                CURRENT ACTIVE ADMINISTRATIVE SESSION
              </div>
              <div className="border border-[#E4E0DB] rounded-[8px] overflow-x-auto bg-white">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="h-10 bg-[#F9F9F7] border-b border-[#E4E0DB] text-xs font-medium text-[#6B6667]">
                      <th className="px-4">IP Address</th>
                      <th className="px-4">Login Time</th>
                      <th className="px-4">Last Activity</th>
                      <th className="px-4">Device / Browser</th>
                      <th className="px-4 text-right">Channel Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs text-[#111111]">
                    <tr className="h-12 hover:bg-[#F9F9F7]/50">
                      <td className="px-4 font-mono font-medium">{sessionInfo.ipAddress}</td>
                      <td className="px-4">{formatDateTime(sessionInfo.loginAt)}</td>
                      <td className="px-4 text-[#6B6667]">
                        {formatDateTime(sessionInfo.lastSeenAt)}
                      </td>
                      <td className="px-4">
                        <span className="inline-flex items-center gap-1.5 text-[#111111]">
                          <Monitor className="w-3.5 h-3.5 text-[#6B6667]" />
                          <span>{sessionInfo.deviceLabel}</span>
                        </span>
                      </td>
                      <td className="px-4 text-right">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#ECFDF5] text-[#20885A] border border-[#A7F3D0]">
                          {sessionInfo.channelStatus}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Detailed Login & Signout History */}
            <div>
              <div className="text-[11px] font-medium text-[#6B6667] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>LOGIN &amp; SIGNOUT HISTORY ({sessionHistory.length})</span>
              </div>
              <div className="border border-[#E4E0DB] rounded-[8px] overflow-x-auto bg-white">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="h-10 bg-[#F9F9F7] border-b border-[#E4E0DB] text-xs font-medium text-[#6B6667]">
                      <th className="px-4">Login Time</th>
                      <th className="px-4">Signout Time</th>
                      <th className="px-4">Duration</th>
                      <th className="px-4">IP Address</th>
                      <th className="px-4">Device</th>
                      <th className="px-4 text-right">Session Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E0DB] text-xs text-[#111111]">
                    {loadingSessions ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[#6B6667]">
                          Loading login and signout history...
                        </td>
                      </tr>
                    ) : sessionHistory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[#6B6667]">
                          No prior login/signout records recorded yet for this account. New logins and rotations appear here automatically.
                        </td>
                      </tr>
                    ) : (
                      sessionHistory.map((item) => (
                        <tr key={item.id} className="h-11 hover:bg-[#F9F9F7]/60">
                          <td className="px-4 whitespace-nowrap">
                            <span className="font-medium">{formatDateTime(item.loginAt)}</span>
                            {item.isCurrent && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-[#FFF0E8] text-[#FF5A1F] text-[10px] font-semibold">
                                Current
                              </span>
                            )}
                          </td>
                          <td className="px-4 whitespace-nowrap text-[#6B6667]">
                            {item.logoutAt ? formatDateTime(item.logoutAt) : "Still Active"}
                          </td>
                          <td className="px-4 font-mono text-[11px] text-[#6B6667]">
                            {item.durationMinutes} min
                          </td>
                          <td className="px-4 font-mono text-[11px]">{item.ipAddress}</td>
                          <td className="px-4 truncate max-w-[200px]" title={item.userAgent}>
                            {item.deviceLabel}
                          </td>
                          <td className="px-4 text-right whitespace-nowrap">
                            {item.isActive ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-medium bg-[#ECFDF5] text-[#20885A] border border-[#A7F3D0]">
                                ACTIVE
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-medium bg-[#F4F1EA] text-[#6B6667] border border-[#E4E0DB]">
                                {item.logoutReason || "SIGNED_OUT"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Security Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E4E0DB]">
              <div className="text-[11px] text-[#6B6667]">
                Rotate your active JWT immediately or revoke all active sessions across devices.
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTokenModalOpen(true)}
                  className="h-9 px-3.5 rounded-[8px] bg-white border border-[#E4E0DB] text-[#111111] text-xs font-medium hover:bg-[#F7F7F5] transition-colors flex items-center gap-2 shadow-2xs"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#6B6667]" />
                  <span>Regenerate Session Auth Token</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLogoutModalOpen(true)}
                  className="h-9 px-3.5 rounded-[8px] bg-[#FEF2F2] border border-[#FCA5A5] text-[#DA1E28] text-xs font-medium hover:bg-[#DA1E28] hover:text-white transition-colors flex items-center gap-2 shadow-2xs"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out All Active Sessions</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <footer className="mt-8 py-5 border-t border-[#E4E0DB] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B6667]">
        <div>Affordz Operations Central Management</div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#20885A]" />
            Backend API Connected
          </span>
          <span>Access Role: {profile.role}</span>
        </div>
      </footer>

      {/* Token Rotation Modal */}
      {tokenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 space-y-4 border border-[#E4E0DB] shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[8px] bg-[#EFF6FF] text-[#0043CE] flex items-center justify-center shrink-0">
                <Key className="w-4 h-4 text-[#0043CE]" />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  Rotate Session Auth Token
                </h3>
                <p className="text-xs text-[#6B6667]">
                  Invalidates your current JWT JTI and issues a fresh session immediately
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] text-xs text-[#B45309] leading-relaxed">
              Your previous session token will be closed with reason{" "}
              <span className="font-mono font-semibold">TOKEN_ROTATED</span> and logged in your session history.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTokenModalOpen(false)}
                disabled={rotatingToken}
                className="px-4 py-2 border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#6B6667]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRotateToken()}
                disabled={rotatingToken}
                className="px-4 py-2 bg-[#111111] text-white rounded-[8px] text-xs font-medium hover:bg-[#333333] disabled:opacity-50"
              >
                {rotatingToken ? "Rotating..." : "Rotate Token Now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke All Sessions Modal */}
      {logoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-[12px] max-w-md w-full p-6 space-y-4 border border-[#E4E0DB] shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[8px] bg-[#FEF2F2] text-[#DA1E28] flex items-center justify-center shrink-0">
                <LogOut className="w-4 h-4 text-[#DA1E28]" />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  Sign Out All Active Sessions?
                </h3>
                <p className="text-xs text-[#6B6667]">
                  Revokes every active admin token in PostgreSQL and closes this session
                </p>
              </div>
            </div>

            <p className="text-xs text-[#6B6667] leading-relaxed">
              All active browser sessions for this account will be stamped with a signout timestamp and terminated immediately.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                disabled={revokingAll}
                className="px-4 py-2 border border-[#E4E0DB] rounded-[8px] text-xs font-medium text-[#6B6667]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSignOutAll()}
                disabled={revokingAll}
                className="px-4 py-2 bg-[#DA1E28] hover:bg-[#b0161e] text-white rounded-[8px] text-xs font-medium disabled:opacity-50"
              >
                {revokingAll ? "Revoking Sessions..." : "Confirm Sign Out All"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
