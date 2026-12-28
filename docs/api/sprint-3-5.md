# Backend API — Sprint 3–5

Base path: `/api`. Protected endpoints require `Authorization: Bearer <access-token>`.
JSON endpoints use `Content-Type: application/json`; document uploads use
`multipart/form-data`.

## US-13 — Komentar dokumen

Comments are attached to a specific immutable document version. `reference` can
store a page, chapter, or other viewer anchor. A reply references a top-level
comment with `parentId`; cross-document replies and deeper nesting are rejected.

### `GET /api/documents/{documentId}/comments`

Returns comments in creation order, including the author's identity and
`parentId` for rendering threads. Only the assigned student and supervisor can
read comments.

### `POST /api/documents/{documentId}/comments`

Roles: `STUDENT`, `SUPERVISOR`, limited to their shared supervision.

```json
{
  "body": "Tolong jelaskan dasar pemilihan metode ini.",
  "reference": "Bab 3, halaman 24",
  "parentId": null
}
```

`body` is required (1–5000 characters); `reference` is optional (up to 500
characters); `parentId` is an optional UUID. Each comment is audited.

## US-14 — Dokumen berversi

### `POST /api/student/documents`

Roles: `STUDENT`. Multipart fields:

- `file`: one PDF or DOCX file (required).
- `documentType`: `DRAFT_TA` (default) or `FINAL`.
- `sessionId`: optional UUID belonging to the student's own supervision.

The configured maximum is `UPLOAD_MAX_SIZE_MB` (20 MB by default). The backend
checks extension, MIME type, and file signature. Each supervision and document
type has an independent, monotonically increasing version sequence; prior
versions remain read-only. The storage key is opaque and is never returned as a
public URL.

Storage configuration follows PR #39: `STORAGE_DRIVER=local` for development
with `STORAGE_LOCAL_DIR=./uploads`, or `STORAGE_DRIVER=supabase` with
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and
`SUPABASE_STORAGE_BUCKET`. Production buckets must be private. The service-role
key stays on the backend; downloads always pass through authenticated routes.

### `GET /api/student/documents`

Returns document versions for the authenticated student's supervision.

### `GET /api/supervisions/{supervisionId}/documents`

Roles: `STUDENT`, `SUPERVISOR`; access is limited to the assigned supervision.

### `GET /api/lecturer/students/{studentId}/documents`

Roles: `SUPERVISOR`; only the assigned supervisor can retrieve the list.

### `GET /api/documents/{documentId}/download`

Roles: `STUDENT`, `SUPERVISOR`; only the assigned parties can download the
file. Responses are private, non-cacheable attachments with `nosniff`.

## US-15 — Status revisi

### `GET /api/lecturer/students/{studentId}/revisions`

Roles: `SUPERVISOR`; returns revisions, their source session/document, and
chronological status history for an assigned student.

### `POST /api/lecturer/students/{studentId}/revisions`

Creates a revision for one of the student's sessions. Required fields:
`sessionId` (UUID), `description` (3–5000 characters), and `category`
(`RINGAN`, `MAYOR`, `LAINNYA`). `documentId` can optionally identify the
reviewed version.

### `GET /api/student/revisions`

Returns the authenticated student's revisions and status history.

### `PATCH /api/revisions/{revisionId}/status`

Allowed transitions:

| Actor | Current status | New status | Additional requirement |
|---|---|---|---|
| Student | `OPEN` | `IN_PROGRESS` | — |
| Student | `IN_PROGRESS` | `AWAITING_REVIEW` | `documentId` from the same supervision |
| Supervisor | `AWAITING_REVIEW` | `COMPLETED` | — |
| Supervisor | `AWAITING_REVIEW` | `IN_PROGRESS` | Optional `note` |

Each accepted change writes a `RevisionHistory` and `ChangeLog` row in one
transaction. Invalid transitions return `409`; an attempt by a student to
complete an item returns `403`.

## US-16 — Ekspor PDF logbook

### `GET /api/student/supervision/logbook-export`

Roles: `STUDENT`. Downloads an `application/pdf` logbook for the authenticated
student. Only completed sessions marked `TERVERIFIKASI` and `isVerified=true`
are included. The export contains student/supervisor identity, thesis title,
session notes, lecturer feedback, and verification time.

## US-17 — Progres dan timeline

### `GET /api/student/supervision/timeline`

Returns one timeline for the authenticated student.

### `GET /api/lecturer/students/{studentId}/timeline`

Returns one timeline only when the student is assigned to the authenticated
supervisor.

### `GET /api/admin/supervisions/timeline`

Admin-only summary of all supervisions.

The response aggregates the measurable in-scope checkpoints CP-2 through CP-5:
supervisor/title assignment, verified sessions/logbook eligibility, presence
of a draft, and outstanding revisions. It also returns latest document
versions, revision status/history, target dates, and chronological activity.
Proposal approval (CP-1) and defense approval (CP-6) remain product gaps and
are intentionally not synthesized from unrelated data.
