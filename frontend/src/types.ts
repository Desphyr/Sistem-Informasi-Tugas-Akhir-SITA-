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

export type SessionModality = "ONLINE" | "OFFLINE";
export type SessionVerificationStatus =
  | "MENUNGGU_VERIFIKASI"
  | "TERVERIFIKASI"
  | "PERLU_PERBAIKAN";

export interface SessionNote {
  id: string;
  supervisionId: string;
  scheduleRequestId: string | null;
  scheduledAt: string;
  modality: SessionModality;
  topic: string;
  discussionSummary: string | null;
  supervisorGuidance: string | null;
  followUp: string | null;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED";
  verificationStatus: SessionVerificationStatus;
  logbookNotes: string | null;
  isVerified: boolean;
  submittedById: string | null;
  submittedAt: string;
  supervisorFeedback: string | null;
  verifiedById: string | null;
  verifiedAt: string | null;
  verifiedBy?: { id: string; fullName: string } | null;
  scheduleRequest?: {
    id: string;
    startsAt: string;
    endsAt: string;
    status: string;
  } | null;
  createdAt: string;
  updatedAt?: string;
}

export type DocumentType = "DRAFT_TA" | "FINAL";

export interface DocumentVersion {
  id: string;
  supervisionId: string;
  sessionId: string | null;
  uploadedById: string;
  fileName: string;
  mimeType: string;
  versionNumber: number;
  documentType: DocumentType;
  fileSize: number | null;
  checksum: string | null;
  createdAt: string;
  uploadedBy?: { id: string; fullName: string };
  session?: { id: string; scheduledAt: string; topic: string } | null;
}

export interface DocumentComment {
  id: string;
  documentId: string;
  authorId: string;
  parentId: string | null;
  reference: string | null;
  body: string;
  createdAt: string;
  author?: { id: string; fullName: string; role: UserRole };
}

export type RevisionCategory = "RINGAN" | "MAYOR" | "LAINNYA";
export type RevisionStatus = "OPEN" | "IN_PROGRESS" | "AWAITING_REVIEW" | "COMPLETED";

export interface RevisionHistoryEntry {
  id?: string;
  previousStatus: RevisionStatus | null;
  status: RevisionStatus;
  note: string | null;
  createdAt: string;
  changedBy?: { id: string; fullName: string; role: UserRole };
}

export interface RevisionItem {
  id: string;
  sessionId: string;
  documentId: string | null;
  description: string;
  category: RevisionCategory;
  status: RevisionStatus;
  createdAt: string;
  topic?: string;
  session?: { id: string; scheduledAt: string; topic: string };
  document?: {
    id: string;
    fileName: string;
    versionNumber: number;
    documentType: DocumentType;
  } | null;
  history: RevisionHistoryEntry[];
}

export interface TimelineCheckpoint {
  id: string;
  title: string;
  status: "TERCAPAI" | "BELUM";
  verifiedSessions?: number;
  requiredSessions?: number;
  openRevisionCount?: number;
  blocker: string | null;
}

export interface TimelineActivity {
  type: string;
  id: string;
  occurredAt: string | null;
  title: string;
  status: string;
}

export interface SupervisionTimeline {
  supervisionId: string;
  student: { id: string; fullName: string; identifierNumber: string | null };
  supervisor: { id: string; fullName: string; identifierNumber: string | null };
  thesisTitle: string | null;
  scope: string;
  progressPercent: number;
  completedCheckpoints: number;
  totalCheckpoints: number;
  activeCheckpoint: string | null;
  checkpoints: TimelineCheckpoint[];
  eligibility: SupervisionEligibility;
  revisions: RevisionItem[];
  latestDocuments: Array<{
    id: string;
    fileName: string;
    versionNumber: number;
    documentType: DocumentType;
    createdAt: string;
  }>;
  targets: Array<{
    id: string;
    title: string;
    targetAt: string;
    status: "OPEN" | "COMPLETED";
    completedAt: string | null;
  }>;
  timeline: TimelineActivity[];
}
