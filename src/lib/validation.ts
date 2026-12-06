/**
 * Centralized field validation helpers and limits for Kudicart-admin.
 */

export const ADMIN_LIMITS = {
  NAME_MAX: 120,
  EMAIL_MAX: 255,
  PASSWORD_MIN: 6,
  ADMIN_PASSWORD_MIN: 8,
  PASSWORD_MAX: 128,
  PHONE_MAX: 20,
  ADDRESS_MAX: 255,
  TITLE_MAX: 200,
  SHORT_TEXT_MAX: 100,
  DESCRIPTION_MAX: 2000,
  NOTE_MAX: 500,
  URL_MAX: 2048,
  CODE_MAX: 50,
  IMAGE_MAX_BYTES: 5 * 1024 * 1024, // 5MB
} as const;

export const ADMIN_PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  INDIAN_PHONE: /^(\+?91[\-\s]?|0)?[6-9]\d{9}$/,
  GSTIN: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
  IFSC: /^[A-Z]{4}0[A-Z0-9]{6}$/,
  UPI_ID: /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/,
  BANK_ACCOUNT: /^\d{9,18}$/,
  HEX_COLOR: /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/,
  SLUG: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  COUPON_CODE: /^[A-Z0-9_-]{3,50}$/,
  CATEGORY_CODE: /^[A-Z0-9_-]{2,50}$/,
} as const;

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= ADMIN_LIMITS.EMAIL_MAX && ADMIN_PATTERNS.EMAIL.test(trimmed);
}

export function isValidIndianPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  return /^[6-9]\d{9}$/.test(last10) && !/^(\d)\1{9}$/.test(last10);
}

export function isValidHttpOrRelativeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > ADMIN_LIMITS.URL_MAX) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidDateRange(startDate?: string, endDate?: string): boolean {
  if (!startDate || !endDate) return true;
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  return end >= start;
}

export function isValidTimeRange(openTime?: string, closeTime?: string): boolean {
  if (!openTime || !closeTime) return false;
  return closeTime > openTime;
}

export function validateImageFile(file: File): string | null {
  if (!file.type || !file.type.startsWith('image/')) {
    return 'Please select a valid image file (JPEG, PNG, or WebP).';
  }
  if (file.size > ADMIN_LIMITS.IMAGE_MAX_BYTES) {
    return 'Image file size must be 5 MB or less.';
  }
  return null;
}
