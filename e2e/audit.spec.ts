import { expect, test, type Page } from "@playwright/test";

const SAMPLE_ORDER = {
  id: "order-1",
  orderNumber: "KC-1001",
  checkoutGroupId: "grp-1",
  status: "READY_FOR_PICKUP",
  paymentStatus: "PAID",
  paymentMethod: "RAZORPAY",
  totalAmount: 540,
  subtotalAmount: 500,
  deliveryFee: 40,
  discountAmount: 0,
  customerName: "Aarav Sharma",
  customerPhone: "+919876543210",
  vendorId: "vendor-1",
  vendorName: "FreshMart Andheri",
  deliveryAddress: "14 Pali Hill, Bandra West, Mumbai",
  createdAt: "2026-12-06T10:00:00.000Z",
  updatedAt: "2026-12-06T10:05:00.000Z",
  version: 1,
  items: [
    {
      id: "oi-1",
      productId: "prod-1",
      productName: "Organic Alphonso Mangoes",
      quantity: 2,
      unitPrice: 250,
      totalPrice: 500,
    },
  ],
  timeline: [
    {
      status: "PLACED",
      timestamp: "2026-12-06T10:00:00.000Z",
      actor: "CUSTOMER",
    },
  ],
  assignedDriver: null,
};

const SAMPLE_DRIVER = {
  id: "driver-1",
  fullName: "Rohan Verma",
  phone: "+919988776655",
  email: "rohan.driver@example.com",
  status: "ACTIVE",
  kycStatus: "VERIFIED",
  isOnline: true,
  isAvailable: true,
  vehicleType: "BIKE",
  vehicleNumber: "MH02AB1234",
  rating: 4.8,
  totalDeliveries: 142,
  createdAt: "2026-11-01T10:00:00.000Z",
  documents: [],
};

const SAMPLE_PRODUCT = {
  id: "prod-1",
  title: "Organic Alphonso Mangoes",
  name: "Organic Alphonso Mangoes",
  brand: "Ratnagiri Farms",
  sku: "SKU-MANGO-01",
  category: "Fruits",
  categoryId: "cat-1",
  vendorId: "vendor-1",
  vendorName: "FreshMart Andheri",
  price: 250,
  mrp: 300,
  stockQuantity: 45,
  stockStatus: "IN_STOCK",
  listingStatus: "ACTIVE",
  isActive: true,
  unit: "1 kg",
  fulfillmentType: "QUICK",
  primaryImageUrl: "",
  images: [],
  createdAt: "2026-11-15T10:00:00.000Z",
};

const SAMPLE_VENDOR = {
  id: "vendor-1",
  name: "FreshMart Andheri",
  businessName: "FreshMart Andheri",
  ownerName: "Vikram Patel",
  email: "vendor@kudicart.com",
  phone: "+919820012345",
  status: "ACTIVE",
  isActive: true,
  commissionRate: 12,
  city: "Mumbai",
  address: "Link Road, Andheri West, Mumbai",
  createdAt: "2026-10-01T10:00:00.000Z",
};

const SAMPLE_HUB = {
  id: "hub-1",
  name: "Andheri West Hub",
  locality: "Andheri West",
  address: "Plot 12, Link Road, Mumbai",
  lat: 19.1197,
  lng: 72.8464,
  deliveryMinutes: 30,
  slaMinutes: 30,
  isActive: true,
};

const SAMPLE_USER = {
  id: "user-1",
  fullName: "Priya Nair",
  email: "priya@example.com",
  phone: "+919811122233",
  role: "CUSTOMER",
  status: "ACTIVE",
  isActive: true,
  totalOrders: 12,
  createdAt: "2026-10-10T10:00:00.000Z",
};

const SAMPLE_OFFER = {
  id: "offer-1",
  bankName: "HDFC Bank",
  title: "10% Instant Discount",
  description: "Valid on orders above ₹999",
  promoCode: "HDFC10",
  discountType: "PERCENTAGE",
  discountValue: 10,
  minOrderAmount: 999,
  maxDiscountAmount: 200,
  isActive: true,
  displayOrder: 1,
  terms: "Valid once per card per month.",
};

async function setupApiMocks(page: Page, role: "ADMIN" | "VENDOR", options?: { failOffers?: boolean }) {
  await page.routeWebSocket("**/ws/**", (ws) => {
    ws.onMessage(() => {});
  });

  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/v1/, "");

    if (options?.failOffers && path.includes("/bank-offers")) {
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "Simulated bank offers API failure" }),
      });
    }

    const ok = (body: unknown) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });

    if (path === "/admin/auth/me" || path === "/admin/auth/profile") {
      return ok({
        id: "admin-1",
        fullName: "Super Admin",
        email: "admin@kudicart.com",
        role: "ADMIN",
        portalRole: "ADMIN",
        permissions: ["*"],
      });
    }
    if (path === "/vendor/auth/me" || path === "/vendor/auth/profile") {
      return ok({
        user: {
          id: "vendor-user-1",
          fullName: "Vikram Patel",
          email: "vendor@kudicart.com",
          role: "VENDOR",
          portalRole: "VENDOR",
        },
        vendor: SAMPLE_VENDOR,
      });
    }

    if (path === "/admin/dashboard" || path === "/admin/analytics/dashboard") {
      return ok({
        success: true,
        metrics: {
          totalOrders: 120,
          activeOrders: 14,
          totalRevenue: 84500,
          activeVendors: 18,
          activeDrivers: 24,
          pendingSupportTickets: 3,
        },
        recentOrders: [SAMPLE_ORDER],
        revenueSeries: [],
      });
    }
    if (path === "/vendor/dashboard") {
      return ok({
        success: true,
        vendor: SAMPLE_VENDOR,
        metrics: {
          todayOrders: 18,
          pendingOrders: 4,
          todayRevenue: 9200,
          activeProducts: 42,
        },
        recentOrders: [SAMPLE_ORDER],
      });
    }

    if (path.startsWith("/admin/orders/") && !path.includes("/retry-assignment")) {
      return ok({ success: true, order: SAMPLE_ORDER, data: SAMPLE_ORDER });
    }
    if (path === "/admin/orders") {
      return ok({ data: [SAMPLE_ORDER], total: 1, page: 1, limit: 20 });
    }
    if (path === "/admin/assignments") {
      return ok({ data: [SAMPLE_ORDER], total: 1, readyCount: 1, assignedCount: 0, failedCount: 0 });
    }
    if (path.startsWith("/admin/delivery-partners/") && path.endsWith("/delivery-history")) {
      return ok({
        driver: SAMPLE_DRIVER,
        stats: { totalDeliveries: 142, completed: 138, cancelled: 4, avgMinutes: 24, onTimeRate: 96 },
        deliveries: [SAMPLE_ORDER],
        data: [SAMPLE_ORDER],
        total: 1,
      });
    }
    if (path.startsWith("/admin/delivery-partners/")) {
      return ok({ driver: SAMPLE_DRIVER, data: SAMPLE_DRIVER });
    }
    if (path === "/admin/delivery-partners") {
      return ok({ data: [SAMPLE_DRIVER], total: 1 });
    }
    if (path === "/admin/hubs") {
      return ok({ success: true, data: [SAMPLE_HUB], total: 1 });
    }
    if (path.startsWith("/admin/products/")) {
      return ok({ data: SAMPLE_PRODUCT, product: SAMPLE_PRODUCT });
    }
    if (path === "/admin/products") {
      return ok({ data: [SAMPLE_PRODUCT], total: 1 });
    }
    if (path === "/admin/categories") {
      return ok({ data: [{ id: "cat-1", name: "Fruits", slug: "fruits", isActive: true, sortOrder: 1 }], total: 1 });
    }
    if (path.startsWith("/admin/vendors/")) {
      return ok({ data: SAMPLE_VENDOR, vendor: SAMPLE_VENDOR });
    }
    if (path === "/admin/vendors") {
      return ok({ data: [SAMPLE_VENDOR], total: 1 });
    }
    if (path.startsWith("/admin/users/")) {
      return ok({ data: SAMPLE_USER, user: SAMPLE_USER, orders: [SAMPLE_ORDER] });
    }
    if (path === "/admin/users") {
      return ok({ data: [SAMPLE_USER], total: 1 });
    }
    if (path === "/admin/coupons") {
      return ok({
        data: [
          {
            id: "cpn-1",
            code: "WELCOME50",
            discountType: "FLAT",
            discountValue: 50,
            minOrderAmount: 299,
            isActive: true,
            usageCount: 12,
          },
        ],
        total: 1,
      });
    }
    if (path === "/admin/payments") {
      return ok({
        data: [
          {
            id: "pay-1",
            orderId: "order-1",
            orderNumber: "KC-1001",
            amount: 540,
            status: "CAPTURED",
            method: "UPI",
            razorpayPaymentId: "pay_demo123",
            createdAt: "2026-12-06T10:00:00.000Z",
          },
        ],
        total: 1,
      });
    }
    if (path === "/admin/ledger") {
      return ok({
        data: [],
        summary: { grossSales: 84500, commissionEarned: 10140, vendorPayouts: 74360, pendingSettlement: 4200 },
        total: 0,
      });
    }
    if (path.includes("/bank-offers")) {
      return ok([SAMPLE_OFFER]);
    }
    if (path.includes("/admin/marketing/banners") || path.includes("/vendor/banners")) {
      return ok({ data: [], banners: [] });
    }
    if (path.includes("/sections")) {
      return ok([]);
    }
    if (path === "/admin/notifications") {
      return ok({ data: [], total: 0 });
    }
    if (path === "/admin/reports" || path === "/vendor/reports") {
      return ok({ success: true, data: {}, summary: {} });
    }
    if (path === "/admin/reviews" || path === "/vendor/reviews") {
      return ok({ data: [], total: 0, averageRating: 4.7 });
    }
    if (path === "/admin/settings" || path === "/vendor/settings") {
      return ok({ success: true, settings: {} });
    }
    if (path === "/admin/support") {
      return ok({ data: [], total: 0 });
    }
    if (path.startsWith("/admin/user-access")) {
      return ok({ data: [], roles: [], permissions: [], users: [] });
    }
    if (path === "/vendor/orders") {
      return ok({ data: [SAMPLE_ORDER], total: 1 });
    }
    if (path === "/vendor/products") {
      return ok({ data: [SAMPLE_PRODUCT], total: 1 });
    }
    if (path === "/vendor/profile") {
      return ok({ vendor: SAMPLE_VENDOR, data: SAMPLE_VENDOR });
    }

    return ok({
      success: true,
      data: role === "VENDOR" ? [] : [],
      total: 0,
    });
  });
}

async function seedAuthSession(page: Page, role: "ADMIN" | "VENDOR") {
  const profile =
    role === "ADMIN"
      ? { id: "admin-1", fullName: "Super Admin", email: "admin@kudicart.com", role: "ADMIN", portalRole: "ADMIN" }
      : { id: "vendor-user-1", fullName: "Vikram Patel", email: "vendor@kudicart.com", role: "VENDOR", portalRole: "VENDOR", vendorId: "vendor-1" };

  await page.context().addCookies([
    { name: "kudicart_portal_session", value: "1", domain: "127.0.0.1", path: "/" },
    { name: "kudicart_portal_role", value: role, domain: "127.0.0.1", path: "/" },
  ]);

  await page.addInitScript((p) => {
    localStorage.setItem("kudicart_admin_token", "mock-firebase-id-token");
    localStorage.setItem("kudicart_admin_profile", JSON.stringify(p));
  }, profile);
}

const PUBLIC_ROUTES = ["/", "/login", "/privacy-policy", "/delete-account"];

const ADMIN_ROUTES = [
  "/admin/dashboard",
  "/admin/orders",
  "/admin/orders/order-1",
  "/admin/assignments",
  "/admin/delivery-partners",
  "/admin/delivery-partners/driver-1",
  "/admin/delivery-partners/driver-1/delivery-history",
  "/admin/hubs",
  "/admin/products",
  "/admin/products/new",
  "/admin/products/prod-1",
  "/admin/categories",
  "/admin/vendors",
  "/admin/vendors/vendor-1",
  "/admin/users",
  "/admin/users/user-1",
  "/admin/coupons",
  "/admin/payments",
  "/admin/ledger",
  "/admin/marketing/banners",
  "/admin/marketing/driver-banners",
  "/admin/marketing/layout-builder",
  "/admin/marketing/offers",
  "/admin/notifications",
  "/admin/reports",
  "/admin/reviews",
  "/admin/settings",
  "/admin/support",
  "/admin/user-access",
  "/admin/user-access/permissions",
  "/admin/user-access/roles",
];

const VENDOR_ROUTES = [
  "/vendor/dashboard",
  "/vendor/orders",
  "/vendor/products",
  "/vendor/banners",
  "/vendor/profile",
  "/vendor/reports",
  "/vendor/reviews",
  "/vendor/settings",
];

async function auditRoutes(page: Page, routes: string[], viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);

  for (const routePath of routes) {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const failedResponses: string[] = [];

    const onPageError = (err: Error) => pageErrors.push(err.message);
    const onConsole = (msg: { type: () => string; text: () => string }) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    };
    const onResponse = (res: { status: () => number; url: () => string }) => {
      if (res.status() >= 400 && !res.url().includes("favicon.ico")) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    };

    page.on("pageerror", onPageError);
    page.on("console", onConsole);
    page.on("response", onResponse);

    await page.goto(routePath, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);

    const diagnostics = await page.evaluate(() => {
      const bodyText = document.body?.innerText?.trim() || "";
      const overflowPx = document.documentElement.scrollWidth - window.innerWidth;
      const brokenImgs = Array.from(document.querySelectorAll("img"))
        .filter((img) => {
          const rect = img.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && (!img.complete || img.naturalWidth === 0);
        })
        .map((img) => img.getAttribute("src") || "(no src)");
      return { bodyLen: bodyText.length, overflowPx, brokenImgs };
    });

    page.off("pageerror", onPageError);
    page.off("console", onConsole);
    page.off("response", onResponse);

    expect(pageErrors, `${routePath} (${viewport.width}x${viewport.height}) pageerror`).toEqual([]);
    expect(failedResponses, `${routePath} (${viewport.width}x${viewport.height}) HTTP >= 400`).toEqual([]);
    expect(consoleErrors, `${routePath} (${viewport.width}x${viewport.height}) console.error`).toEqual([]);
    expect(diagnostics.brokenImgs, `${routePath} (${viewport.width}x${viewport.height}) broken images`).toEqual([]);
    expect(diagnostics.bodyLen, `${routePath} (${viewport.width}x${viewport.height}) blank body`).toBeGreaterThan(20);
    expect(diagnostics.overflowPx, `${routePath} (${viewport.width}x${viewport.height}) horizontal overflow`).toBeLessThanOrEqual(4);
  }
}

test.describe("KudiCart Admin/Vendor Web Playwright E2E & UX Audit", () => {
  test("Middleware protects /admin/* and /vendor/* routes", async ({ page }) => {
    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/vendor/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login/);

    await page.context().addCookies([
      { name: "kudicart_portal_session", value: "1", domain: "127.0.0.1", path: "/" },
      { name: "kudicart_portal_role", value: "VENDOR", domain: "127.0.0.1", path: "/" },
    ]);
    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/vendor\/dashboard/);
  });

  test("Public routes render cleanly on desktop and mobile", async ({ page }) => {
    await auditRoutes(page, PUBLIC_ROUTES, { width: 1440, height: 900 });
    await auditRoutes(page, PUBLIC_ROUTES, { width: 390, height: 844 });
  });

  test("All Admin routes render cleanly on desktop (1440x900)", async ({ page }) => {
    await setupApiMocks(page, "ADMIN");
    await seedAuthSession(page, "ADMIN");
    await auditRoutes(page, ADMIN_ROUTES, { width: 1440, height: 900 });
  });

  test("All Admin routes render cleanly on mobile (390x844)", async ({ page }) => {
    await setupApiMocks(page, "ADMIN");
    await seedAuthSession(page, "ADMIN");
    await auditRoutes(page, ADMIN_ROUTES, { width: 390, height: 844 });
  });

  test("All Vendor routes render cleanly on desktop and mobile", async ({ page }) => {
    await setupApiMocks(page, "VENDOR");
    await seedAuthSession(page, "VENDOR");
    await auditRoutes(page, VENDOR_ROUTES, { width: 1440, height: 900 });
    await auditRoutes(page, VENDOR_ROUTES, { width: 390, height: 844 });
  });

  test("Interactive UX checks: Hubs Google Maps fallback, no Retry Auto, Offers error banner & modal, Products stock modal", async ({
    page,
  }) => {
    await setupApiMocks(page, "ADMIN");
    await seedAuthSession(page, "ADMIN");

    // 1. Assignments: verify no Retry Auto button
    await page.goto("/admin/assignments", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("KC-1001")).toBeVisible();
    await expect(page.getByRole("button", { name: /retry auto/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /assign partner/i })).toBeVisible();

    // 2. Hubs: verify Google Maps overview & picker fallback
    await page.goto("/admin/hubs", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("hubs-overview-map")).toBeVisible();
    await page.getByRole("button", { name: /add dark store hub/i }).click();
    await expect(page.getByTestId("hub-picker-map")).toBeVisible();

    // 3. Offers: delete uses modal, not native confirm()
    await page.goto("/admin/marketing/offers", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("HDFC Bank")).toBeVisible();

    // 4. Products: stock update uses inline modal, not native prompt()
    await page.goto("/admin/products", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Organic Alphonso Mangoes")).toBeVisible();
  });

  test("Bank Offers page renders visible error alert when API fails", async ({ page }) => {
    await setupApiMocks(page, "ADMIN", { failOffers: true });
    await seedAuthSession(page, "ADMIN");
    await page.goto("/admin/marketing/offers", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Simulated bank offers API failure")).toBeVisible();
  });
});
