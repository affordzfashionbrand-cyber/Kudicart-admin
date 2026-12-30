/**
 * Affordz Admin Production API Client
 * Centralized, typed HTTP client interfacing the Affordz backend (/api/v1/admin/*)
 */

import type {
  CreateDarkStoreHubInput,
  CreateDarkStoreProductInput,
  DarkStoreHub,
  UpdateDarkStoreHubInput,
} from "../types/products";
import type {
  AdminCoupon,
  CreateCouponInput,
  UpdateCouponInput,
} from "../types/coupons";
import type {
  DriverDeliveryStats,
  DriverDeliveryRecord,
  DeliveryDetailResponse,
} from "../types/drivers";
import type {
  HomeBanner,
  CreateBannerInput,
  UpdateBannerInput,
  BankOffer,
  CreateBankOfferInput,
  UpdateBankOfferInput,
  HomeSectionConfig,
  UpdateSectionConfigInput,
  HomeSectionItem,
  CreateSectionItemInput,
  UpdateSectionItemInput,
} from "../types/marketing";
import {
  getFreshFirebaseIdToken,
  signOutFirebase,
  subscribeFirebaseTokenRefresh,
} from "./firebase";
import { captureClientError } from "./sentry";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api/v1";

const TOKEN_KEY = "kudicart_admin_token";
const PROFILE_KEY = "kudicart_admin_profile";
export const PORTAL_SESSION_COOKIE = "kudicart_portal_session";
export const PORTAL_ROLE_COOKIE = "kudicart_portal_role";

function setCookieValue(name: string, value: string, rememberMe: boolean): void {
  if (typeof document === "undefined") return;
  const maxAge = rememberMe ? "; Max-Age=2592000" : "";
  const secure =
    typeof window !== "undefined" && window.location?.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${maxAge}${secure}`;
}

function clearCookieValue(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string, rememberMe: boolean = true): void {
  if (typeof window === "undefined") return;
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  }
  setCookieValue(PORTAL_SESSION_COOKIE, "1", rememberMe);
}

export function clearAuthToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(PROFILE_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(PROFILE_KEY);
  clearCookieValue(PORTAL_SESSION_COOKIE);
  clearCookieValue(PORTAL_ROLE_COOKIE);
}

export function getStoredProfile(): any | null {
  if (typeof window === "undefined") return null;
  const raw =
    localStorage.getItem(PROFILE_KEY) || sessionStorage.getItem(PROFILE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredProfile(profile: any, rememberMe: boolean = true): void {
  if (typeof window === "undefined") return;
  if (rememberMe) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    sessionStorage.removeItem(PROFILE_KEY);
  } else {
    sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.removeItem(PROFILE_KEY);
  }
  const role = getPortalRole(profile);
  if (role) {
    setCookieValue(PORTAL_ROLE_COOKIE, role, rememberMe);
  }
}

export type PortalRole = "ADMIN" | "VENDOR";

export function getPortalRole(profile: any): PortalRole | null {
  if (!profile || typeof profile !== "object") return null;
  const explicitPortal = String(profile.portalRole || "").toUpperCase();
  if (explicitPortal === "ADMIN" || explicitPortal === "VENDOR") {
    return explicitPortal as PortalRole;
  }

  const rawRole = String(profile.role || "").trim().toUpperCase();
  if (rawRole === "VENDOR") return "VENDOR";
  if (rawRole === "ADMIN" || Boolean(profile.adminId)) return "ADMIN";
  if (Boolean(profile.vendorId) || Boolean(profile.vendor)) return "VENDOR";
  if (rawRole && rawRole !== "CUSTOMER" && rawRole !== "DRIVER") {
    return "ADMIN";
  }
  return null;
}

function getRememberMePreference(): boolean {
  if (typeof window === "undefined") return true;
  if (sessionStorage.getItem(TOKEN_KEY)) return false;
  return true;
}

let refreshInFlight: Promise<string | null> | null = null;
let lastSyncedFirebaseIdToken: string | null = null;

async function exchangeFirebaseTokenWithBackend(
  idToken: string,
  portal: PortalRole
): Promise<string | null> {
  const endpoint =
    portal === "VENDOR"
      ? "/vendor/auth/firebase/login"
      : "/admin/auth/firebase/login";
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.token) return null;

    const rememberMe = getRememberMePreference();
    setAuthToken(data.token, rememberMe);
    if (data.user) {
      setStoredProfile(
        {
          ...data.user,
          portalRole: portal,
          ...(data.vendor !== undefined ? { vendor: data.vendor } : {}),
        },
        rememberMe
      );
    }
    lastSyncedFirebaseIdToken = idToken;
    return data.token;
  } catch {
    return null;
  }
}

export async function refreshSessionToken(
  forceRefresh: boolean = true
): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const portal = getPortalRole(getStoredProfile());
    if (!portal) return null;
    const freshIdToken = await getFreshFirebaseIdToken(forceRefresh);
    if (!freshIdToken) return null;
    return exchangeFirebaseTokenWithBackend(freshIdToken, portal);
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export function initAuthTokenRefreshListener(): () => void {
  if (typeof window === "undefined") return () => {};
  return subscribeFirebaseTokenRefresh((idToken) => {
    if (!idToken || idToken === lastSyncedFirebaseIdToken) return;
    const currentJwt = getAuthToken();
    const portal = getPortalRole(getStoredProfile());
    if (!currentJwt || !portal || refreshInFlight) return;
    void exchangeFirebaseTokenWithBackend(idToken, portal);
  });
}

export class ApiError extends Error {
  statusCode: number;
  data: any;

  constructor(message: string, statusCode: number, data?: any) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.data = data;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  hasRetried: boolean = false
): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (res.status === 401) {
      if (
        !hasRetried &&
        !endpoint.includes("/auth/firebase/login") &&
        !endpoint.includes("/auth/login") &&
        !endpoint.includes("/auth/logout")
      ) {
        const refreshedToken = await refreshSessionToken(true);
        if (refreshedToken) {
          return request<T>(endpoint, options, true);
        }
      }
      clearAuthToken();
      void signOutFirebase();
      if (
        typeof window !== "undefined" &&
        !window.location.pathname.startsWith("/login")
      ) {
        window.location.href = "/login";
      }
      throw new ApiError("Session expired or unauthorized.", 401);
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMsg =
        data.message ||
        (Array.isArray(data.message) ? data.message.join(", ") : null) ||
        `Request failed with status ${res.status}`;
      const apiErr = new ApiError(errorMsg, res.status, data);
      if (res.status >= 500) {
        captureClientError(apiErr, {
          endpoint,
          method: options.method || "GET",
          status: res.status,
        });
      }
      throw apiErr;
    }

    return data as T;
  } catch (err: any) {
    if (err instanceof ApiError) {
      throw err;
    }
    const networkErr = new ApiError(
      err?.message || "Network error. Please verify backend connectivity.",
      0
    );
    captureClientError(err instanceof Error ? err : networkErr, {
      endpoint,
      method: options.method || "GET",
      status: 0,
    });
    throw networkErr;
  }
}

export const api = {
  auth: {
    login: async (credentials: {
      email: string;
      password: string;
      rememberMe?: boolean;
    }) => {
      const { email, password, rememberMe = true } = credentials;
      const res = await request<{
        success: boolean;
        token: string;
        role?: string;
        user: {
          id: string;
          adminId?: string;
          email: string;
          name: string;
          role: string;
          avatarUrl?: string;
        };
      }>("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (res.token) {
        const portal =
          getPortalRole({ ...res.user, role: res.role || res.user?.role }) ||
          "ADMIN";
        setAuthToken(res.token, rememberMe);
        setStoredProfile({ ...res.user, portalRole: portal }, rememberMe);
      }
      return res;
    },
    loginAdminFirebase: async (idToken: string, rememberMe: boolean = true) => {
      const res = await request<{
        success: boolean;
        token: string;
        role?: string;
        user: Record<string, any>;
      }>("/admin/auth/firebase/login", {
        method: "POST",
        body: JSON.stringify({ idToken }),
      });
      if (res.token) {
        setAuthToken(res.token, rememberMe);
        setStoredProfile({ ...res.user, portalRole: "ADMIN" }, rememberMe);
      }
      return res;
    },
    loginFirebase: async (idToken: string, rememberMe: boolean = true) => {
      return api.auth.loginAdminFirebase(idToken, rememberMe);
    },
    getProfile: async () => {
      const res = await request<{
        id: string;
        adminId?: string;
        email: string;
        name: string;
        role: string;
        department?: string;
        status?: string;
        twoFactorEnabled?: boolean;
        lastLogin?: string;
        permissions?: string[];
      }>("/admin/auth/me");
      if (res) {
        setStoredProfile(
          { ...res, portalRole: "ADMIN" },
          getRememberMePreference()
        );
      }
      return { ...res, portalRole: "ADMIN" as const };
    },
    updateProfile: async (payload: { displayName?: string; email?: string }) => {
      return request<{
        success: boolean;
        user: Record<string, any>;
      }>("/admin/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    logout: async () => {
      try {
        await request("/admin/auth/logout", { method: "POST" });
      } finally {
        clearAuthToken();
        await signOutFirebase();
      }
    },
  },
  vendorAuth: {
    loginFirebase: async (idToken: string, rememberMe: boolean = true) => {
      const res = await request<{
        success: boolean;
        token: string;
        role?: string;
        user: Record<string, any>;
        vendor?: Record<string, any> | null;
      }>("/vendor/auth/firebase/login", {
        method: "POST",
        body: JSON.stringify({ idToken }),
      });
      if (res.token) {
        setAuthToken(res.token, rememberMe);
        setStoredProfile(
          {
            ...res.user,
            portalRole: "VENDOR",
            vendor: res.vendor ?? null,
          },
          rememberMe
        );
      }
      return res;
    },
    getProfile: async () => {
      const res = await request<{
        user: Record<string, any>;
        vendor: Record<string, any> | null;
      }>("/vendor/auth/me");
      if (res?.user) {
        setStoredProfile(
          {
            ...res.user,
            portalRole: "VENDOR",
            vendor: res.vendor ?? null,
          },
          getRememberMePreference()
        );
      }
      return { ...res, portalRole: "VENDOR" as const };
    },
    updateProfile: async (payload: {
      name?: string;
      phone?: string;
      storeName?: string;
      contactPerson?: string;
      address?: string;
    }) => {
      return request<{
        success: boolean;
        user: Record<string, any>;
        vendor: Record<string, any> | null;
      }>("/vendor/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    logout: async () => {
      try {
        await request("/vendor/auth/logout", { method: "POST" });
      } finally {
        clearAuthToken();
        await signOutFirebase();
      }
    },
  },

  dashboard: {
    getSummary: async (range: string = "today") => {
      return request<{
        operationalQueues: {
          unassignedOrders: number;
          pendingBoutiques: number;
          driverKyc: number;
        };
        metrics: {
          totalOrders: number;
          grossVolume: number;
          activeVendors: number;
          totalVendors: number;
          activeDeliveryFleet: number;
        };
        lifecyclePipeline: {
          placed: number;
          accepted: number;
          preparing: number;
          readyForPickup: number;
          assigned: number;
          pickedUp: number;
          inTransit: number;
          delivered: number;
        };
        recentOrders: any[];
      }>(`/admin/dashboard/summary?dateRange=${encodeURIComponent(range)}`);
    },
  },

  users: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number; page: number; limit: number; totalPages?: number }>(
        `/admin/users${qs ? `?${qs}` : ""}`
      );
    },
    getById: async (id: string) => {
      return request<any>(`/admin/users/${id}`);
    },
    updateStatus: async (id: string, payload: { status: string; reason?: string }) => {
      return request<{ success: boolean; message: string; user: any }>(
        `/admin/users/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
  },

  vendors: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number; page: number; limit: number }>(
        `/admin/vendors${qs ? `?${qs}` : ""}`
      );
    },
    onboard: async (data: any) => {
      return request<{
        success: boolean;
        message: string;
        vendor: any;
        credentials: { email: string; temporaryPassword: string; loginUrl: string };
      }>("/admin/vendors/onboard", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    getById: async (id: string) => {
      return request<any>(`/admin/vendors/${id}`);
    },
    approve: async (id: string) => {
      return request<{ success: boolean; vendor: any }>(
        `/admin/vendors/${id}/approve`,
        { method: "POST" }
      );
    },
    reject: async (id: string, reason: string) => {
      return request<{ success: boolean; vendor: any }>(
        `/admin/vendors/${id}/reject`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        }
      );
    },
    toggleSuspend: async (id: string, reason?: string) => {
      return request<{ success: boolean; vendor: any }>(
        `/admin/vendors/${id}/suspend`,
        {
          method: "PATCH",
          body: JSON.stringify({ reason }),
        }
      );
    },
    delete: async (id: string) => {
      return request<{ success: boolean; message: string }>(
        `/admin/vendors/${id}`,
        {
          method: "DELETE",
        }
      );
    },
    resetPassword: async (id: string, password: string) => {
      return request<{ success: boolean; message: string }>(
        `/admin/vendors/${id}/reset-password`,
        {
          method: "POST",
          body: JSON.stringify({ password }),
        }
      );
    },
  },

  categories: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number }>(
        `/admin/categories${qs ? `?${qs}` : ""}`
      );
    },
    create: async (data: any) => {
      return request<any>("/admin/categories", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    update: async (id: string, data: any) => {
      return request<any>(`/admin/categories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    delete: async (id: string) => {
      return request<{ success: boolean }>(`/admin/categories/${id}`, {
        method: "DELETE",
      });
    },
  },

  hubs: {
    list: async (
      paramsOrIncludeInactive: boolean | { includeInactive?: boolean; search?: string } = false
    ) => {
      const query = new URLSearchParams();
      if (typeof paramsOrIncludeInactive === "boolean") {
        if (paramsOrIncludeInactive) query.set("includeInactive", "true");
      } else {
        if (paramsOrIncludeInactive?.includeInactive) query.set("includeInactive", "true");
        if (paramsOrIncludeInactive?.search?.trim()) query.set("search", paramsOrIncludeInactive.search.trim());
      }
      const qs = query.toString();
      return request<{
        success: boolean;
        data: DarkStoreHub[];
        total: number;
      }>(`/admin/hubs${qs ? `?${qs}` : ""}`);
    },
    create: async (payload: CreateDarkStoreHubInput) => {
      return request<{
        success: boolean;
        message: string;
        data: DarkStoreHub;
      }>("/admin/hubs", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    update: async (id: string, payload: UpdateDarkStoreHubInput) => {
      return request<{
        success: boolean;
        message: string;
        data: DarkStoreHub;
      }>(`/admin/hubs/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    delete: async (id: string) => {
      return request<{
        success: boolean;
        message: string;
        data?: DarkStoreHub | null;
      }>(`/admin/hubs/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    },
  },
  coupons: {
    list: async (params?: { search?: string; status?: string }) => {
      const query = new URLSearchParams();
      if (params?.search) query.set("search", params.search);
      if (params?.status && params.status !== "ALL") query.set("status", params.status);
      const qs = query.toString();
      return request<{
        data: AdminCoupon[];
        total: number;
      }>(`/admin/coupons${qs ? `?${qs}` : ""}`);
    },
    create: async (payload: CreateCouponInput) => {
      return request<{
        success: boolean;
        message: string;
        coupon: AdminCoupon;
      }>("/admin/coupons", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    update: async (id: string, payload: UpdateCouponInput) => {
      return request<{
        success: boolean;
        message: string;
        coupon: AdminCoupon;
      }>(`/admin/coupons/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    delete: async (id: string) => {
      return request<{
        success: boolean;
        message: string;
      }>(`/admin/coupons/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    },
  },

  products: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number; page: number; limit: number }>(
        `/admin/products${qs ? `?${qs}` : ""}`
      );
    },
    getById: async (id: string) => {
      return request<any>(`/admin/products/${id}`);
    },
    create: async (payload: CreateDarkStoreProductInput) => {
      return request<{
        success: boolean;
        message: string;
        product: any;
      }>("/admin/products", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    updateStatus: async (id: string, status: string) => {
      return request<any>(`/admin/products/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    },
    updateStock: async (id: string, stock: number) => {
      return request<any>(`/admin/products/${id}/stock`, {
        method: "PATCH",
        body: JSON.stringify({ stock }),
      });
    },
  },

  media: {
    upload: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<{
        success: boolean;
        message: string;
        url: string;
        filePath: string;
        size: number;
        mimetype: string;
      }>("/admin/media/upload", {
        method: "POST",
        body: formData,
      });
    },
  },

  orders: {
    list: async (params: Record<string, any> = {}) => {
      const sanitized = { ...params };
      if (sanitized.limit !== undefined) {
        const num = Number(sanitized.limit);
        if (Number.isFinite(num)) {
          sanitized.limit = Math.min(Math.max(1, num), 100);
        }
      }
      const qs = new URLSearchParams(sanitized).toString();
      return request<{ data: any[]; total: number; page: number; limit: number }>(
        `/admin/orders${qs ? `?${qs}` : ""}`
      );
    },
    getById: async (id: string) => {
      return request<any>(`/admin/orders/${id}`);
    },
    assignDriver: async (orderId: string, driverId: string) => {
      return request<{ success: boolean; order: any }>(
        `/admin/orders/${orderId}/assign-driver`,
        {
          method: "POST",
          body: JSON.stringify({ driverId }),
        }
      );
    },
    accept: async (orderId: string) => {
      return request<{ success: boolean; order: any }>(
        `/admin/orders/${orderId}/accept`,
        { method: "POST" }
      );
    },
    prepare: async (orderId: string) => {
      return request<{ success: boolean; order: any }>(
        `/admin/orders/${orderId}/prepare`,
        { method: "POST" }
      );
    },
    readyForPickup: async (orderId: string) => {
      return request<{ success: boolean; order: any }>(
        `/admin/orders/${orderId}/ready-for-pickup`,
        { method: "POST" }
      );
    },
    cancel: async (orderId: string, reason?: string, expectedVersion?: number) => {
      return request<{ success: boolean; order: any }>(
        `/admin/orders/${orderId}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({ reason, expectedVersion }),
        }
      );
    },
    reconcileReturn: async (orderId: string, note?: string) => {
      return request<{ success: boolean; order: any }>(
        `/admin/orders/${orderId}/reconcile-return`,
        {
          method: "POST",
          body: JSON.stringify({ note }),
        }
      );
    },
  },

  assignments: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{
        data: any[];
        total: number;
        readyCount: number;
        assignedCount: number;
        failedCount?: number;
      }>(`/admin/assignments${qs ? `?${qs}` : ""}`);
    },
    assign: async (orderId: string, driverId: string) => {
      return request<{ success: boolean; order: any }>(
        `/admin/assignments/${orderId}/assign`,
        {
          method: "POST",
          body: JSON.stringify({ driverId }),
        }
      );
    },
  },

  deliveryPartners: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number; page: number; limit: number }>(
        `/admin/delivery-partners${qs ? `?${qs}` : ""}`
      );
    },
    getById: async (id: string) => {
      return request<any>(`/admin/delivery-partners/${id}`);
    },
    reviewKyc: async (
      id: string,
      payload: { status: "APPROVED" | "REJECTED"; rejectionReason?: string; rejectedDocuments?: string[] }
    ) => {
      return request<{ success: boolean; partner?: any; driverId?: string; kycStatus?: string }>(
        `/admin/delivery-partners/${id}/kyc-review`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
    updateStatus: async (id: string, status: string) => {
      return request<{ success: boolean; driver?: any }>(
        `/admin/delivery-partners/${id}/availability`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );
    },
    updateAccountStatus: async (
      id: string,
      payload: { status: "ACTIVE" | "SUSPENDED"; reason?: string }
    ) => {
      return request<{ success: boolean; message: string; driver?: any }>(
        `/admin/delivery-partners/${encodeURIComponent(id)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    getDeliveryStats: async (id: string) => {
      return request<DriverDeliveryStats>(
        `/admin/delivery-partners/${id}/delivery-stats`
      );
    },
    getDeliveries: async (id: string, params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{
        data: DriverDeliveryRecord[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(`/admin/delivery-partners/${id}/deliveries${qs ? `?${qs}` : ""}`);
    },
    getDeliveryDetail: async (id: string, deliveryId: string) => {
      return request<DeliveryDetailResponse>(
        `/admin/delivery-partners/${id}/deliveries/${deliveryId}`
      );
    },
  },

  payments: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number; page: number; limit: number }>(
        `/admin/payments${qs ? `?${qs}` : ""}`
      );
    },
    getMetrics: async () => {
      return request<any>("/admin/payments/metrics");
    },
    getById: async (id: string) => {
      return request<any>(`/admin/payments/${id}`);
    },
    reconcile: async (payload?: {
      pendingThresholdMinutes?: number;
      expiryThresholdMinutes?: number;
    }) => {
      return request<{
        reconciledCount?: number;
        expiredCount?: number;
        checkedCount?: number;
        [key: string]: any;
      }>("/admin/payments/reconcile", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      });
    },
  },

  ledger: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{
        data: any[];
        rawEntries?: any[];
        total: number;
        page?: number;
        limit?: number;
      }>(`/admin/ledger${qs ? `?${qs}` : ""}`);
    },
    getMetrics: async () => {
      return request<any>("/admin/ledger/metrics");
    },
    updateStatus: async (id: string, status: string) => {
      return request<{ success: boolean; entry: any }>(
        `/admin/ledger/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );
    },
  },

  reviews: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number; page: number; limit: number }>(
        `/admin/reviews${qs ? `?${qs}` : ""}`
      );
    },
    moderate: async (id: string, status: string) => {
      return request<{ success: boolean; review: any }>(
        `/admin/reviews/${id}/moderate`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );
    },
    delete: async (id: string) => {
      return request<{ success: boolean }>(`/admin/reviews/${id}`, {
        method: "DELETE",
      });
    },
  },

  support: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{
        data: any[];
        total: number;
        page?: number;
        limit?: number;
        counts?: { all: number; open: number; inProgress: number; resolved: number; closed: number };
        sourceCounts?: { all: number; customer: number; driver: number };
      }>(
        `/admin/support/tickets${qs ? `?${qs}` : ""}`
      );
    },
    getById: async (id: string) => {
      return request<any>(`/admin/support/tickets/${id}`);
    },
    updateTicket: async (
      id: string,
      payload: { status?: string; assignee?: string; resolutionRemarks?: string }
    ) => {
      return request<{ success: boolean; ticket: any }>(
        `/admin/support/tickets/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
  },

  userAccess: {
    listUsers: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{ data: any[]; total: number }>(
        `/admin/user-access/users${qs ? `?${qs}` : ""}`
      );
    },
    inviteUser: async (payload: {
      name: string;
      email: string;
      role: string;
      roleId?: string;
      password?: string;
      department?: string;
      status?: "ACTIVE" | "INACTIVE" | "SUSPENDED";
    }) => {
      return request<{ success: boolean; message?: string; user: any; temporaryPassword?: string }>(
        "/admin/user-access/users",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
    updateRole: async (
      id: string,
      payloadOrRole: string | { role?: string; roleId?: string; status?: string }
    ) => {
      const body =
        typeof payloadOrRole === "string" ? { role: payloadOrRole } : payloadOrRole;
      return request<{ success: boolean; user: any }>(
        `/admin/user-access/users/${id}/role`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );
    },
    listRoles: async () => {
      return request<{ data: any[]; total: number; modules?: any[] }>("/admin/user-access/roles");
    },
    createRole: async (payload: {
      name: string;
      description?: string;
      permissions?: Record<string, string[]>;
    }) => {
      return request<{ success: boolean; message?: string; role: any }>(
        "/admin/user-access/roles",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
    updateRoleDef: async (
      id: string,
      payload: { name?: string; description?: string }
    ) => {
      return request<{ success: boolean; message?: string; role: any }>(
        `/admin/user-access/roles/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    deleteRole: async (id: string) => {
      return request<{ success: boolean; message?: string }>(
        `/admin/user-access/roles/${id}`,
        {
          method: "DELETE",
        }
      );
    },
    listPermissions: async () => {
      return request<{
        data: Record<string, Record<string, string[]>>;
        roles?: any[];
        modules?: any[];
      }>("/admin/user-access/permissions");
    },
    updatePermissions: async (payload: {
      roleId: string;
      permissions: Record<string, string[]>;
    }) => {
      return request<{ success: boolean; message?: string; permissions?: any }>(
        "/admin/user-access/permissions",
        {
          method: "PUT",
          body: JSON.stringify(payload),
        }
      );
    },
  },

  reports: {
    getMetrics: async (
      category: "ORDERS" | "VENDORS" | "DRIVERS" | "REVIEWS" | "CATALOG" = "ORDERS",
      rangeOrParams:
        | string
        | { dateRange?: string; startDate?: string; endDate?: string } = "MONTH"
    ) => {
      const qs = new URLSearchParams();
      if (typeof rangeOrParams === "string") {
        qs.set("dateRange", rangeOrParams);
      } else {
        if (rangeOrParams.dateRange) qs.set("dateRange", rangeOrParams.dateRange);
        if (rangeOrParams.startDate) qs.set("startDate", rangeOrParams.startDate);
        if (rangeOrParams.endDate) qs.set("endDate", rangeOrParams.endDate);
      }
      return request<any>(
        `/admin/reports/${encodeURIComponent(category)}?${qs.toString()}`
      );
    },
    downloadCsv: async (
      category: "ORDERS" | "VENDORS" | "DRIVERS" | "REVIEWS" | "CATALOG",
      params: { dateRange?: string; startDate?: string; endDate?: string } = {}
    ) => {
      const qs = new URLSearchParams();
      if (params.dateRange) qs.set("dateRange", params.dateRange);
      if (params.startDate) qs.set("startDate", params.startDate);
      if (params.endDate) qs.set("endDate", params.endDate);
      const token = getAuthToken();
      const res = await fetch(
        `${API_BASE_URL}/admin/reports/${encodeURIComponent(category)}/export?${qs.toString()}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (!res.ok) {
        throw new Error(`Export failed with HTTP ${res.status}`);
      }
      return res.text();
    },
  },

  notifications: {
    list: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{
        data: any[];
        total: number;
        unreadCount: number;
      }>(`/admin/notifications${qs ? `?${qs}` : ""}`);
    },
    markAsRead: async (id: string) => {
      return request<{ success: boolean }>(`/admin/notifications/${id}/read`, {
        method: "PATCH",
      });
    },
    broadcast: async (payload: {
      title: string;
      message: string;
      scope: string;
      severity: string;
    }) => {
      return request<{ success: boolean; notification: any }>(
        "/admin/notifications/broadcast",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
  },

  settings: {
    getProfile: async () => {
      return request<{
        profile: any;
        activeSession: any;
        sessionHistory: any[];
      }>("/admin/settings/profile");
    },
    updateProfile: async (payload: { displayName?: string; email?: string }) => {
      return request<{ success: boolean; message?: string; profile?: any }>(
        "/admin/settings/profile",
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    rotateSession: async () => {
      return request<{ success: boolean; message?: string; token?: string; session?: any }>(
        "/admin/settings/sessions/rotate",
        {
          method: "POST",
        }
      );
    },
    revokeAllSessions: async () => {
      return request<{ success: boolean; revokedCount?: number; message?: string }>(
        "/admin/settings/sessions/revoke-all",
        {
          method: "POST",
        }
      );
    },
  },

  myNotifications: {
    list: async (params: { limit?: number; unreadOnly?: boolean; category?: string } = {}) => {
      const qs = new URLSearchParams();
      if (params.limit !== undefined) qs.set("limit", String(params.limit));
      if (params.unreadOnly) qs.set("unreadOnly", "true");
      if (params.category) qs.set("category", params.category);
      const q = qs.toString();
      return request<{ items: any[]; unreadCount: number; total: number }>(
        `/notifications${q ? `?${q}` : ""}`
      );
    },
    markRead: async (id: string) => {
      return request<{ success: boolean; notification: any }>(`/notifications/${id}/read`, {
        method: "PATCH",
      });
    },
    markAllRead: async () => {
      return request<{ success: boolean; updatedCount: number }>(`/notifications/read-all`, {
        method: "PATCH",
      });
    },
  },

  vendorOrders: {
    list: async (status?: string) => {
      const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
      const res = await request<{ vendorId?: string | null; storeName?: string; orders?: any[] } | any[]>(
        `/vendor/orders${qs}`
      );
      if (Array.isArray(res)) {
        return { vendorId: null, storeName: "", orders: res };
      }
      return {
        vendorId: res?.vendorId ?? null,
        storeName: res?.storeName || "",
        orders: Array.isArray(res?.orders) ? res.orders : [],
      };
    },
    getById: async (id: string) => {
      return request<any>(`/vendor/orders/${id}`);
    },
    accept: async (id: string) => {
      return request<any>(`/vendor/orders/${id}/accept`, { method: "POST" });
    },
    prepare: async (id: string) => {
      return request<any>(`/vendor/orders/${id}/prepare`, { method: "POST" });
    },
    readyForPickup: async (id: string) => {
      return request<any>(`/vendor/orders/${id}/ready-for-pickup`, { method: "POST" });
    },
    reject: async (id: string, reason: string, expectedVersion?: number) => {
      return request<any>(`/vendor/orders/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason, expectedVersion }),
      });
    },
    reconcileReturn: async (id: string, note?: string) => {
      return request<any>(`/vendor/orders/${id}/reconcile-return`, {
        method: "POST",
        body: JSON.stringify({ note }),
      });
    },
  },
  marketing: {
    // Banners
    getBanners: async (params?: {
      targetApp?: "CUSTOMER" | "DRIVER" | string;
      placement?: string;
      targetGender?: string;
      isActive?: boolean | string;
      status?: string;
      vendorId?: string;
    }) => {
      const q = new URLSearchParams();
      if (params?.targetApp) q.set("targetApp", params.targetApp);
      if (params?.placement) q.set("placement", params.placement);
      if (params?.targetGender) q.set("targetGender", params.targetGender);
      if (params?.isActive !== undefined) q.set("isActive", String(params.isActive));
      if (params?.status && params.status !== "ALL") q.set("status", params.status);
      if (params?.vendorId) q.set("vendorId", params.vendorId);
      const qs = q.toString() ? `?${q.toString()}` : "";
      return request<HomeBanner[]>(`/admin/home/banners${qs}`);
    },
    getBannerById: async (id: string) => {
      return request<HomeBanner>(`/admin/home/banners/${id}`);
    },
    createBanner: async (data: CreateBannerInput) => {
      return request<HomeBanner>("/admin/home/banners", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    updateBanner: async (id: string, data: UpdateBannerInput) => {
      return request<HomeBanner>(`/admin/home/banners/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    approveBanner: async (id: string) => {
      return request<HomeBanner>(`/admin/home/banners/${encodeURIComponent(id)}/approve`, {
        method: "POST",
      });
    },
    rejectBanner: async (id: string, rejectionComment: string) => {
      return request<HomeBanner>(`/admin/home/banners/${encodeURIComponent(id)}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejectionComment }),
      });
    },
    deleteBanner: async (id: string) => {
      return request<{ success: boolean; message: string }>(`/admin/home/banners/${id}`, {
        method: "DELETE",
      });
    },
    reorderBanners: async (items: { id: string; displayOrder: number; isActive?: boolean }[]) => {
      return request<{ success: boolean; count: number }>("/admin/home/banners/reorder", {
        method: "PATCH",
        body: JSON.stringify({ items }),
      });
    },
    getBannerPlacementSettings: async () => {
      return request<
        Record<string, { label: string; customerVisible: boolean; vendorAllowed: boolean }>
      >("/admin/home/banners/placement-settings");
    },
    updateBannerPlacementSettings: async (
      data: Record<string, { customerVisible?: boolean; vendorAllowed?: boolean }>
    ) => {
      return request<
        Record<string, { label: string; customerVisible: boolean; vendorAllowed: boolean }>
      >("/admin/home/banners/placement-settings", {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },

    // Bank Offers
    getBankOffers: async (params?: { isActive?: boolean | string }) => {
      const q = new URLSearchParams();
      if (params?.isActive !== undefined) q.set("isActive", String(params.isActive));
      const qs = q.toString() ? `?${q.toString()}` : "";
      return request<BankOffer[]>(`/admin/home/bank-offers${qs}`);
    },
    getBankOfferById: async (id: string) => {
      return request<BankOffer>(`/admin/home/bank-offers/${id}`);
    },
    createBankOffer: async (data: CreateBankOfferInput) => {
      return request<BankOffer>("/admin/home/bank-offers", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    updateBankOffer: async (id: string, data: UpdateBankOfferInput) => {
      return request<BankOffer>(`/admin/home/bank-offers/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    deleteBankOffer: async (id: string) => {
      return request<{ success: boolean; message: string }>(`/admin/home/bank-offers/${id}`, {
        method: "DELETE",
      });
    },
    reorderBankOffers: async (items: { id: string; displayOrder: number; isActive?: boolean }[]) => {
      return request<{ success: boolean; count: number }>("/admin/home/bank-offers/reorder", {
        method: "PATCH",
        body: JSON.stringify({ items }),
      });
    },

    // Sections & Curated Items
    getSections: async () => {
      return request<HomeSectionConfig[]>("/admin/home/sections");
    },
    updateSection: async (sectionKey: string, data: UpdateSectionConfigInput) => {
      return request<HomeSectionConfig>(`/admin/home/sections/${sectionKey}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    reorderSections: async (sections: { sectionKey: string; displayOrder: number; isEnabled?: boolean }[]) => {
      return request<{ success: boolean; count: number }>("/admin/home/sections/reorder", {
        method: "PATCH",
        body: JSON.stringify({ sections }),
      });
    },
    addSectionItem: async (sectionKey: string, data: CreateSectionItemInput) => {
      return request<HomeSectionItem>(`/admin/home/sections/${sectionKey}/items`, {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    updateSectionItem: async (itemId: string, data: UpdateSectionItemInput) => {
      return request<HomeSectionItem>(`/admin/home/sections/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    deleteSectionItem: async (itemId: string) => {
      return request<{ success: boolean; message: string }>(`/admin/home/sections/items/${itemId}`, {
        method: "DELETE",
      });
    },
    reorderSectionItems: async (items: { id: string; displayOrder: number; isActive?: boolean }[]) => {
      return request<{ success: boolean; count: number }>("/admin/home/sections/items/reorder", {
        method: "PATCH",
        body: JSON.stringify({ items }),
      });
    },
  },

  vendorPortal: {
    getStoreStatus: async () => {
      return request<{
        vendorId: string;
        storeName: string;
        isOnline: boolean;
        isCurrentlyOpen: boolean;
        autoScheduleEnabled: boolean;
        operatingHours: any;
        notificationEmail?: string;
        categoryCommissions: { id: string; categoryId: string; categoryName: string; commissionRate: number }[];
      }>("/vendor/store/status");
    },
    toggleStoreStatus: async (isOnline: boolean) => {
      return request<{ success: boolean; isOnline: boolean; message: string }>("/vendor/store/status", {
        method: "PATCH",
        body: JSON.stringify({ isOnline }),
      });
    },
    updateOperatingHours: async (data: { operatingHours: any; autoScheduleEnabled?: boolean }) => {
      return request<{ success: boolean; operatingHours: any; message: string }>("/vendor/store/operating-hours", {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    getFinanceOverview: async () => {
      return request<{
        vendorId: string;
        storeName: string;
        grossRevenue: number;
        commissionClaimed: number;
        netEarnings: number;
        settledPayouts: number;
        pendingBalance: number;
        bankDetails?: any;
        categoryCommissions: { categoryId: string; categoryName: string; commissionRate: number }[];
        recentTransactions: any[];
      }>("/vendor/finance/overview");
    },
    getProducts: async (params: Record<string, any> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request<{
        vendorId: string;
        storeName: string;
        total: number;
        products: any[];
      }>(`/vendor/products${qs ? `?${qs}` : ""}`);
    },
    createProduct: async (data: any) => {
      return request<{ success: boolean; product: any; message: string }>("/vendor/products", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    updateProductStatus: async (id: string, status: string) => {
      return request<{ success: boolean; product: any }>(`/vendor/products/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    },
    updateProductStock: async (id: string, stock: number) => {
      return request<{ success: boolean; product: any }>(`/vendor/products/${id}/stock`, {
        method: "PATCH",
        body: JSON.stringify({ stock }),
      });
    },
    uploadMedia: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<{
        success: boolean;
        url: string;
        path: string;
      }>("/media/upload", {
        method: "POST",
        body: formData,
      });
    },
    getBanners: async () => {
      return request<{
        vendorId: string | null;
        storeName: string;
        banners: HomeBanner[];
      }>("/vendor/banners");
    },
    getBannerEligibleTargets: async () => {
      return request<{
        vendorId: string;
        storeName: string;
        categories: Array<{ id: string; name: string; productCount: number }>;
        products: Array<{
          id: string;
          title: string;
          price: number;
          categoryId: string;
          categoryName: string;
          image?: string;
        }>;
        allowedPlacements: Array<{ value: "HERO_CAROUSEL" | "EDITORIAL_STRIP" | "MODERN_REDEFINED"; label: string }>;
      }>("/vendor/banners/eligible-targets");
    },
    createBanner: async (data: {
      title: string;
      subtitle?: string;
      discountText?: string;
      imageUrl: string;
      placement?: "HERO_CAROUSEL" | "EDITORIAL_STRIP" | "MODERN_REDEFINED";
      targetGender?: string;
      tag?: string;
      actionType: "CATEGORY" | "PRODUCT";
      categoryId?: string;
      productId?: string;
      actionValue?: string;
    }) => {
      return request<{
        success: boolean;
        message: string;
        banner: HomeBanner;
      }>("/vendor/banners", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    deleteBanner: async (id: string) => {
      return request<{ success: boolean; message: string }>(
        `/vendor/banners/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
    },
    getReviews: async (params: { search?: string; rating?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.search) q.set("search", params.search);
      if (params.rating && params.rating !== "ALL") q.set("rating", params.rating);
      const qs = q.toString() ? `?${q.toString()}` : "";
      return request<{
        vendorId: string;
        storeName: string;
        metrics: {
          total: number;
          averageRating: number;
          fiveStarCount: number;
          fourStarCount: number;
          threeStarCount: number;
          lowStarCount: number;
        };
        reviews: Array<{
          id: string;
          customerName: string;
          productId: string;
          productName: string;
          productImage?: string | null;
          orderNumber?: string;
          rating: number;
          comment: string;
          status: string;
          verified: boolean;
          date: string;
        }>;
      }>(`/vendor/reviews${qs}`);
    },
    getReports: async () => {
      return request<{
        vendorId: string;
        storeName: string;
        grossRevenue: number;
        commissionClaimed: number;
        netEarnings: number;
        settledPayouts: number;
        pendingBalance: number;
        categoryCommissions: { categoryId: string; categoryName: string; commissionRate: number }[];
        recentTransactions: Array<{
          id: string;
          orderId?: string | null;
          entryType: string;
          amount: number;
          description?: string;
          createdAt: string;
        }>;
        orderSummary: {
          totalOrders: number;
          deliveredCount: number;
          cancelledCount: number;
          returnedCount: number;
          deliveredGmv: number;
        };
        recentOrders: Array<{
          id: string;
          orderNumber: string;
          status: string;
          totalAmount: number;
          createdAt: string;
        }>;
      }>("/vendor/reports");
    },
    exportReportsCsv: async () => {
      return request<{
        vendorId: string;
        storeName: string;
        filename: string;
        csv: string;
      }>("/vendor/reports/export");
    },
  },
};

export const adminApi = api;
