export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export type TicketPriority = "HIGH" | "MEDIUM" | "NORMAL" | "LOW" | "URGENT" | string;

export type TicketCategory =
  | "DELIVERY"
  | "PAYMENT"
  | "RETURN"
  | "ORDER"
  | "ACCOUNT"
  | "GENERAL"
  | "Try & Buy Inspection"
  | "Delivery Delay"
  | "Damaged Goods"
  | "Payment Failure"
  | "Vendor Dispute"
  | "Address Correction"
  | string;

export interface SupportTicketAttachment {
  url: string;
  path?: string;
  name?: string;
  mimeType?: string;
  mediaType?: "image" | "video" | string;
  sizeBytes?: number;
}

export interface SupportTicketDriverInfo {
  id: string;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
  kycStatus?: string;
  isOnline?: boolean;
}

export interface SupportTicketItem {
  id: string; // e.g. #TICK-4032
  ticketSource?: "CUSTOMER" | "DRIVER";
  requesterRole?: string;
  timeAgo: string; // e.g. 1h ago
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNumber?: string; // e.g. #CUS-88219
  customerTier: string; // e.g. Tier-1 VIP or Driver Partner
  driverInfo?: SupportTicketDriverInfo | null;
  attachments?: SupportTicketAttachment[];
  location: string; // e.g. Bandra West, Mumbai
  category: TicketCategory;
  orderNumber: string; // e.g. #KC-98214
  orderProductSummary: string;
  orderAmount: number;
  orderDeliveryStatus: string;
  assignedCourier?: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignee: string; // e.g. Rahul M., Amara O., Unassigned
  subject: string;
  description: string;
  resolutionRemarks?: string;
  resolvedAt?: string;
}
