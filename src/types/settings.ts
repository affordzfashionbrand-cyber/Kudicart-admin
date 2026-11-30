export interface AdminAccountProfile {
  displayName: string;
  email: string;
  staffId: string;
  role: string;
  assignedTerminal: string;
  accessLevel: string;
  assignedPermissions: string;
  verified: boolean;
}

export interface ActiveSessionDetails {
  sessionId?: string | null;
  channelStatus: string;
  authProvider: string;
  ipAddress: string;
  deviceLabel: string;
  userAgent: string;
  loginAt: string;
  lastSeenAt: string;
  isActive: boolean;
  timestamp: string;
}

export interface AdminSessionHistoryItem {
  id: string;
  email: string;
  role: string;
  ipAddress: string;
  deviceLabel: string;
  userAgent: string;
  loginAt: string;
  lastSeenAt: string;
  logoutAt: string | null;
  logoutReason: string | null;
  isActive: boolean;
  isCurrent: boolean;
  durationMinutes: number;
}
