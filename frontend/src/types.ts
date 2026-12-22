export type UserRole = "ADMIN" | "SUPERVISOR" | "STUDENT";
export type ThesisTitleStatus = "PROVISIONAL" | "REVISED" | "APPROVED";

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  identifierNumber?: string | null;
  isActive?: boolean;
  createdAt: string;
}

export interface AuthProfile {
  user: User;
  targetDashboard: string;
  permissions: string[];
}

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
}

export interface UserListResponse {
  users: User[];
  pagination: Pagination;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  entityType: string;
  entityId: string;
  action: string;
  changes: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditListResponse {
  logs: AuditLog[];
  pagination: Pagination;
}

export interface SupervisionParty {
  id: string;
  fullName: string;
  email: string;
  identifierNumber: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface SupervisionParameter {
  id: string;
  key: string;
  minVerifiedSessions: number;
  requireLogbookNotes: boolean;
  updatedById: string | null;
  updatedAt: string;
}

export interface SupervisionEligibility {
  minVerifiedSessions: number;
  requireLogbookNotes: boolean;
  totalSessions: number;
  completedSessions: number;
  verifiedSessions: number;
  logbookFilledSessions: number;
  remainingSessions: number;
  isQuotaMet: boolean;
  isLogbookComplete: boolean;
  eligible: boolean;
  status: "MEMENUHI" | "BELUM_MEMENUHI";
  reasons: string[];
}

export interface Supervision {
  id: string;
  supervisorId: string;
  studentId: string;
  thesisTitle: string | null;
  thesisTitleStatus: ThesisTitleStatus;
  startedAt: string;
  student?: SupervisionParty;
  supervisor?: SupervisionParty;
  eligibility?: SupervisionEligibility;
}
