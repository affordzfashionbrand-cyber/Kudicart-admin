export type ReportCategory = "ORDERS" | "VENDORS" | "DRIVERS" | "REVIEWS" | "CATALOG";

export type ReportingPeriod =
  | "TODAY"
  | "WEEK"
  | "MONTH"
  | "ALL"
  | "CUSTOM";

export interface ReportConfig {
  id: ReportCategory;
  title: string;
  domain: string;
  description: string;
  icon: string;
}

export interface OrdersReportRow {
  orderId: string;
  dateTime: string;
  customerName: string;
  vendorName: string;
  itemsCount: number;
  paymentMethod?: string;
  grossGmv: number;
  commission: number;
  deliveryPartner: string;
  status: string;
}

export interface VendorReportRow {
  vendorId: string;
  boutiqueName: string;
  operatingHub: string;
  totalOrders?: number;
  deliveredOrders: number;
  grossSales: number;
  commissionRate: number;
  commissionRetained: number;
  netPayable: number;
  settlementStatus: string;
}

export interface DriverReportRow {
  partnerId: string;
  name: string;
  phone?: string;
  vehicleType: string;
  kycStatus?: string;
  completedRuns: number;
  payoutTotal: number;
  status: string;
}

export interface ReviewReportRow {
  reviewId: string;
  dateTime: string;
  productTitle: string;
  sku: string;
  customerName: string;
  rating: number;
  comment: string;
  status: string;
  flagReason?: string;
}

export interface CatalogReportRow {
  sku: string;
  title: string;
  brand: string;
  vendor: string;
  nodeHub: string;
  stockQty: number;
  unitsSold?: number;
  lowStockAlert: boolean;
  mrp: number;
  sellingPrice: number;
  status: string;
}
