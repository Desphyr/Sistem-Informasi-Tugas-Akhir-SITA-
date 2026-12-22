# Sprint 3 Session Notes API — US-11

Base path: `/api`. Protected requests require
`Authorization: Bearer <access-token>` and JSON requests require
`Content-Type: application/json`.

Responses use the standard envelope:

```json
{
  "statusCode": 200,
  "message": "Description",
  "data": {}
}
```

Session notes represent completed meetings. `status` is therefore
`COMPLETED`, while `verificationStatus` independently tracks the lecturer's
review (`MENUNGGU_VERIFIKASI`, `TERVERIFIKASI`, or `PERLU_PERBAIKAN`).
Only verified notes are counted by the supervision compliance calculation.

## `POST /api/student/sessions`

Creates a note for the authenticated student's assigned supervision. A
completed direct/ad-hoc session does not need a schedule request. To link a
scheduled meeting, `scheduleRequestId` must refer to an `APPROVED` request
belonging to the student's own supervision.

- Roles: `STUDENT`.
- Required fields: timezone-aware `scheduledAt` (not in the future),
  `modality` (`ONLINE` or `OFFLINE`), `topic` (3–500 characters),
  `discussionSummary`, `supervisorGuidance`, and `followUp` (each 1–5000
  characters).
- Optional field: `scheduleRequestId` (UUID).
- Success `201`: the created session note, initially
  `MENUNGGU_VERIFIKASI`, `isVerified: false`, with submitter identity and
  submission timestamp set by the server.
- Errors: `400` invalid fields, `401` unauthenticated, `403` wrong role,
  `404` missing supervision/request outside the student's scope, `409` linked
  schedule is not approved or already has a note, `500` unexpected failure.

Example:

```http
POST /api/student/sessions
Authorization: Bearer <token>
Content-Type: application/json

{
  "scheduledAt": "2026-12-21T10:00:00+07:00",
  "modality": "OFFLINE",
  "topic": "Review Bab 1",
  "discussionSummary": "Membahas fokus dan batasan masalah.",
  "supervisorGuidance": "Perjelas rumusan masalah pada bagian latar belakang.",
  "followUp": "Mahasiswa memperbarui Bab 1 sebelum pertemuan berikutnya."
}
```

## `PATCH /api/student/sessions/{sessionId}`

Resubmits a corrected note. The request body has the same required fields as
the create endpoint except `scheduleRequestId`. The session date, modality,
topic, and note text are replaced together.

- Roles: `STUDENT`, and only the owner of the session.
- Validation: the note must currently be `PERLU_PERBAIKAN`; a resubmission
  returns it to `MENUNGGU_VERIFIKASI`. The original submitter remains recorded
  and `submittedAt` advances to the resubmission time.
- Success `200`: the updated session note.
- Errors: `400` invalid fields/UUID, `401` unauthenticated, `403` another
  student's session, `404` missing session, `409` note is not awaiting
  correction, `500` unexpected failure.

## `GET /api/student/sessions`

Lists all session notes for the authenticated student's supervision, newest
session first.

- Roles: `STUDENT`.
- Success `200`: array of session notes with any linked schedule summary.
- Errors: `401`, `403`, `404` no assigned supervision, `500`.

## `GET /api/lecturer/students/{studentId}/sessions`

Lists notes for one student.

- Roles: `SUPERVISOR`, and only the student's assigned supervisor.
- Success `200`: array of session notes, newest session first.
- Errors: `400` invalid student UUID, `401`, `403` student is assigned to
  another lecturer, `404` student has no supervision, `500`.

## `PATCH /api/lecturer/sessions/{sessionId}/verify`

Reviews a submitted session note belonging to a student assigned to the
authenticated lecturer.

- Roles: `SUPERVISOR`.
- Request body:

```json
{
  "decision": "TERVERIFIKASI",
  "supervisorFeedback": "Catatan sesuai dengan hasil bimbingan."
}
```

- `decision` must be `TERVERIFIKASI` or `PERLU_PERBAIKAN`.
- `supervisorFeedback` is optional for `TERVERIFIKASI` and required for
  `PERLU_PERBAIKAN`; when provided it is limited to 5000 characters.
- Validation: only a submitted, completed note in `MENUNGGU_VERIFIKASI` can
  be reviewed. The system stores the decision, feedback, lecturer ID, and
  review time. `isVerified` becomes true only for `TERVERIFIKASI`, which makes
  the session count toward US-06 when the logbook requirements are met.
- Success `200`: the updated note, including verifier ID, verifier name, and
  review time.
- Errors: `400` invalid body/UUID, `401` unauthenticated, `403` wrong role or
  another lecturer's student, `404` missing session, `409` already-reviewed
  or non-submitted session, `500` unexpected failure.

The review, `ChangeLog` event, and in-app `SESSION_FEEDBACK` notification to
the student are written in one database transaction.

## Response fields

Session objects include `id`, `supervisionId`, `scheduleRequestId` (nullable),
`scheduledAt`, `modality`, `topic`, `discussionSummary`,
`supervisorGuidance`, `followUp`, `status`, `verificationStatus`,
`logbookNotes`, `isVerified`, `submittedById` (nullable for legacy records),
`submittedAt`, `supervisorFeedback` (nullable), `verifiedById` (nullable),
`verifiedAt` (nullable), `verifiedBy` (`id`, `fullName`, or `null`),
`createdAt`, and `updatedAt`. Linked schedule summaries include `id`,
`startsAt`, `endsAt`, and `status`.

`logbookNotes` is generated from the three required note fields so existing
US-06 compliance reporting remains compatible. Note submission and resubmission
are written to `ChangeLog` in the same database transaction.
