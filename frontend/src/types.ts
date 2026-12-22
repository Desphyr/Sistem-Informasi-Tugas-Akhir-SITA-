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

export interface AvailabilitySlot {
  id: string;
  supervisorId: string;
  startsAt: string;
  endsAt: string;
  status: "AVAILABLE" | "UNAVAILABLE" | "BOOKED";
}

export interface ScheduleRequest {
  id: string;
  supervisionId: string;
  availabilitySlotId: string | null;
  startsAt: string;
  endsAt: string;
  topic: string;
  status: "SCHEDULED" | "PENDING" | "APPROVED" | "REJECTED" | "RESCHEDULE_PROPOSED" | "CANCELLED";
  responseNote: string | null;
  createdAt: string;
  updatedAt: string;
  supervision?: {
    id: string;
    student: { id: string; fullName: string; identifierNumber: string | null };
  };
  availabilitySlot?: AvailabilitySlot | null;
}

export interface TargetDate {
  id: string;
  supervisionId: string;
  createdById: string;
  title: string;
  targetAt: string;
  status: "OPEN" | "COMPLETED";
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; fullName: string; role: UserRole };
  supervision?: {
    id: string;
    student: { id: string; fullName: string };
  };
}

export interface SchedulingNotification {
  id: string;
  userId: string;
  targetDateId: string | null;
  type: string;
  title: string;
  message: string;
  relatedId: string | null;
  availableAt: string;
  readAt: string | null;
  createdAt: string;
  targetDate?: { id: string; title: string; targetAt: string } | null;
}
