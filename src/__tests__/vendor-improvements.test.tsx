import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { OnboardVendorModal } from "@/components/admin/OnboardVendorModal";
import VendorProductsPage from "@/app/vendor/products/page";
import VendorReviewsPage from "@/app/vendor/reviews/page";
import VendorReportsPage from "@/app/vendor/reports/page";

vi.mock("@/components/admin/HubMapPicker", () => ({
  HubMapPicker: () => <div data-testid="hub-map-picker-mock">Map Picker</div>,
}));

const { mockApi } = vi.hoisted(() => ({
  mockApi: {
    categories: {
      list: vi.fn().mockResolvedValue({ data: [{ id: "cat-1", name: "Women Ethnic" }] }),
    },
    userAccess: {
      listRoles: vi.fn().mockResolvedValue({
        data: [{ id: "role-1", name: "Vendor Boutique Manager", slug: "vendor-boutique-manager" }],
      }),
    },
    vendors: {
      onboard: vi.fn().mockResolvedValue({ success: true, credentials: { email: "v@test.com" } }),
    },
    vendorPortal: {
      getProducts: vi.fn().mockResolvedValue({
        vendorId: "v-1",
        storeName: "Blazers",
        total: 1,
        products: [
          {
            id: "prod-1",
            title: "Silk Kurta",
            categoryId: "cat-1",
            categoryName: "Women Ethnic",
            price: 1999,
            stockQuantity: 12,
            listingStatus: "ACTIVE",
            sizes: ["M", "L"],
          },
        ],
      }),
      createProduct: vi.fn().mockResolvedValue({ success: true, product: { id: "prod-2" } }),
      updateProductStock: vi.fn().mockResolvedValue({ success: true }),
      updateProductStatus: vi.fn().mockResolvedValue({ success: true }),
      uploadMedia: vi.fn().mockResolvedValue({ success: true, url: "https://cdn.example.com/a.jpg" }),
      getReviews: vi.fn().mockResolvedValue({
        vendorId: "v-1",
        storeName: "Blazers",
        metrics: { total: 1, averageRating: 5, fiveStarCount: 1, fourStarCount: 0, threeStarCount: 0, lowStarCount: 0 },
        reviews: [
          {
            id: "rev-1",
            customerName: "Aarav",
            productId: "prod-1",
            productName: "Silk Kurta",
            rating: 5,
            comment: "Great fabric quality!",
            status: "PUBLISHED",
            verified: true,
            date: "2026-12-01T00:00:00.000Z",
          },
        ],
      }),
      getReports: vi.fn().mockResolvedValue({
        vendorId: "v-1",
        storeName: "Blazers",
        grossRevenue: 15000,
        commissionClaimed: 1800,
        netEarnings: 13200,
        settledPayouts: 10000,
        pendingBalance: 3200,
        categoryCommissions: [{ categoryId: "cat-1", categoryName: "Women Ethnic", commissionRate: 12 }],
        recentTransactions: [],
        orderSummary: {
          totalOrders: 6,
          deliveredCount: 5,
          cancelledCount: 1,
          returnedCount: 0,
          deliveredGmv: 15000,
        },
        recentOrders: [],
      }),
      exportReportsCsv: vi.fn().mockResolvedValue({
        vendorId: "v-1",
        storeName: "Blazers",
        filename: "blazers-settlements.csv",
        csv: "Date,Type,Order ID,Description,Amount (INR)\n",
      }),
    },
  },
}));

vi.mock("@/lib/api", () => ({
  api: mockApi,
  adminApi: mockApi,
}));

describe("Vendor & Admin PDF Improvements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("OnboardVendorModal starts with empty hub/category, Select Access Role, GSTIN, Legal Name, and Map Pin", async () => {
    render(<OnboardVendorModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />);

    const hubInput = screen.getByPlaceholderText("e.g. Bandra West Node") as HTMLInputElement;
    const categoryInput = screen.getByPlaceholderText("e.g. Women Ethnic") as HTMLInputElement;
    expect(hubInput.value).toBe("");
    expect(categoryInput.value).toBe("");

    expect(screen.getByPlaceholderText("e.g. 27AABCU9603R1ZM")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("e.g. Ananya Silks Pvt. Ltd.")).toBeInTheDocument();
    expect(screen.getByTestId("hub-map-picker-mock")).toBeInTheDocument();

    const roleSelect = screen.getByDisplayValue("Select Access Role") as HTMLSelectElement;
    expect(roleSelect.value).toBe("");
  });

  it("VendorProductsPage maps backend product fields and opens functional Add Boutique Product modal", async () => {
    render(<VendorProductsPage />);

    await waitFor(() => {
      expect(screen.getByText("Silk Kurta")).toBeInTheDocument();
    });
    expect(screen.getAllByText("Women Ethnic").length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole("button", { name: /Add Product/i }));
    expect(screen.getByText("Add Boutique Product")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("e.g. Handloom Chanderi Silk Kurta Set")).toBeInTheDocument();
  });

  it("VendorReviewsPage loads vendor-scoped reviews from backend", async () => {
    render(<VendorReviewsPage />);

    await waitFor(() => {
      expect(screen.getByText("Aarav")).toBeInTheDocument();
    });
    expect(screen.getByText(/Great fabric quality!/)).toBeInTheDocument();
  });

  it("VendorReportsPage loads vendor-specific financial KPIs and order summary", async () => {
    render(<VendorReportsPage />);

    await waitFor(() => {
      expect(screen.getByText("Blazers")).toBeInTheDocument();
    });
    expect(screen.getByText("Gross Store Revenue")).toBeInTheDocument();
    expect(screen.getByText("Export CSV")).toBeInTheDocument();
  });
});
