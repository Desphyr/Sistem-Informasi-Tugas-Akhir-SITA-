# SITA Sprint 2 Scheduling API

Base path: `/api`. All timestamps are ISO 8601 strings with an explicit UTC
offset or `Z`. Protected requests must send
`Authorization: Bearer <access-token>` and JSON request bodies must use
`Content-Type: application/json`.

All responses use this envelope:

```json
{
  "statusCode": 200,
  "message": "Description",
  "data": {}
}
```

Error responses contain `statusCode`, `error`, and `message`. Common errors
are `400 Bad Request` (invalid JSON, fields, or query), `401 Unauthorized`
(missing or invalid token), `403 Forbidden` (wrong role), `404 Not Found`
(resource outside the caller's scope or missing), `409 Conflict` (occupied
slot, overlapping schedule, or invalid state transition), and `500 Internal
Server Error` (unexpected database/server failure).

## Response data shapes

Dates below are serialized as ISO 8601 strings.

- **Availability slot**: `id`, `supervisorId`, `startsAt`, `endsAt`, and
  `status` (`AVAILABLE`, `UNAVAILABLE`, `BOOKED`).
- **Schedule request**: `id`, `supervisionId`, `availabilitySlotId` (UUID or
  `null`), `startsAt`, `endsAt`, `topic`, `status` (`PENDING`, `APPROVED`,
  `REJECTED`, `RESCHEDULE_PROPOSED`, `CANCELLED`), `responseNote` (string or `null`),
  `proposedStartsAt` / `proposedEndsAt` (date or `null`), `createdAt`,
  `updatedAt`, and `availabilitySlot` (object or `null`) when included.
  Supervisor list entries also include `supervision.id` and
  `supervision.student` (`id`, `fullName`, `identifierNumber`).
- **Target date**: `id`, `supervisionId`, `createdById`, `title`, `targetAt`,
  `createdAt`, and `updatedAt`. List entries additionally include
  `createdBy` (`id`, `fullName`, `role`) and `supervision` (`id`, `student`
  with `id` and `fullName`).
- **Notification**: `id`, `userId`, `targetDateId` (UUID or `null`), `type`,
  `title`, `message`, `relatedId` (UUID or `null`), `availableAt`, `readAt`
  (date or `null`), and `createdAt`. Deadline notifications also include
  `targetDate` (`id`, `title`, `targetAt`) when it still exists.

## Availability slots — US-07

### `GET /api/supervisor/availability`

- Authentication: required.
- Roles: `SUPERVISOR`.
- Query: none.
- Success `200`: `data` is an array of availability slot objects.
- Errors: `401`, `403`, `500`.

Example:

```http
GET /api/supervisor/availability
Authorization: Bearer <token>
```

### `GET /api/student/availability`

- Authentication: required.
- Roles: `STUDENT`.
- Query: none.
- Success `200`: `data` is an array of future `AVAILABLE` slots belonging only
  to the caller's assigned supervisor. Slots linked to active schedule requests
  (`PENDING`, `APPROVED`, or `RESCHEDULE_PROPOSED`) are excluded. If the student
  has no assignment, the array is empty.
- Errors: `401`, `403`, `500`.

Example:

```http
GET /api/student/availability
Authorization: Bearer <token>
```

### `POST /api/supervisor/availability`

- Authentication: required.
- Roles: `SUPERVISOR`.
- Request body:

```json
{
  "startsAt": "2027-01-20T09:00:00+07:00",
  "endsAt": "2027-01-20T10:00:00+07:00"
}
```

- Validation: both values must be timezone-aware ISO 8601 timestamps;
  `startsAt` must be in the future; `endsAt` must be later; the slot must not
  overlap another slot owned by the supervisor.
- Success `201`: `data` contains the created slot.
- Errors: `400`, `401`, `403`, `409`, `500`.

Example:

```http
POST /api/supervisor/availability
Authorization: Bearer <token>
Content-Type: application/json

{"startsAt":"2027-01-20T09:00:00+07:00","endsAt":"2027-01-20T10:00:00+07:00"}
```

### `PATCH /api/supervisor/availability/{slotId}`

- Authentication: required.
- Roles: `SUPERVISOR`.
- Request body: same as `POST /api/supervisor/availability`.
- Validation: only the slot owner can update it. Booked/unavailable slots,
  slots with active requests, past times, and overlapping times are rejected.
- Success `200`: `data` contains the updated slot.
- Errors: `400`, `401`, `403`, `404`, `409`, `500`.

Example: `PATCH /api/supervisor/availability/{slotId}` with the same JSON
body as the create example.

### `DELETE /api/supervisor/availability/{slotId}`

- Authentication: required.
- Roles: `SUPERVISOR`.
- Query/body: none.
- Validation: only the owner may delete an available slot; a slot with an
  active request or a booked/unavailable slot cannot be deleted.
- Success `200`: `data` is `{}`.
- Errors: `401`, `403`, `404`, `409`, `500`.

Example: `DELETE /api/supervisor/availability/{slotId}`.

## Schedule requests — US-08 and US-09

### `POST /api/student/schedule-requests`

- Authentication: required.
- Roles: `STUDENT`.
- Request body: choose exactly one of the following forms.

Select an available slot:

```json
{
  "availabilitySlotId": "30000000-0000-0000-0000-000000000006",
  "topic": "Review bab metodologi"
}
```

Propose an alternative time:

```json
{
  "startsAt": "2027-01-20T09:00:00+07:00",
  "endsAt": "2027-01-20T10:00:00+07:00",
  "topic": "Review bab metodologi"
}
```

- Validation: the caller must have an assigned supervisor; topic is 3–500
  characters; alternative timestamps must include a timezone, be in the future,
  and have `endsAt > startsAt`; duplicate/overlapping active requests are
  rejected. Slot identifiers must be valid UUIDs, belong to the assigned
  supervisor, and still be available when checked in the write transaction.
  Concurrent requests for the same slot result in one successful request and
  a `409 Conflict` for the other.
- Success `201`: `data` contains the created request with status `PENDING`.
- Errors: `400`, `401`, `403`, `404`, `409`, `500`.

### `GET /api/student/schedule-requests`

- Authentication: required.
- Roles: `STUDENT`.
- Query: none.
- Success `200`: `data` is an array of only the caller's schedule requests,
  including the related slot when applicable.
- Errors: `401`, `403`, `404` (no supervision assignment), `500`.

Example: `GET /api/student/schedule-requests`.

### `GET /api/supervisor/schedule-requests`

- Authentication: required.
- Roles: `SUPERVISOR`.
- Optional query: `status=PENDING|APPROVED|REJECTED|RESCHEDULE_PROPOSED|CANCELLED`.
- Success `200`: `data` is an array of requests for students assigned to the
  caller, including a minimal student identity and related slot.
- Errors: `400` (invalid status), `401`, `403`, `500`.

Example: `GET /api/supervisor/schedule-requests?status=PENDING`.

### `PATCH /api/supervisor/schedule-requests/{requestId}`

- Authentication: required.
- Roles: `SUPERVISOR`.
- Request body: one of:

```json
{ "decision": "APPROVE" }
```

```json
{ "decision": "REJECT", "note": "Jadwal tersebut bentrok dengan agenda lain." }
```

```json
{
  "decision": "RESCHEDULE",
  "note": "Mohon bimbingan dipindahkan ke siang hari.",
  "startsAt": "2027-01-20T13:00:00+07:00",
  "endsAt": "2027-01-20T14:00:00+07:00"
}
```

- Validation: the request must belong to a student assigned to the caller and
  be `PENDING`; `REJECT` and `RESCHEDULE` require a note (maximum 1000
  characters); `RESCHEDULE` also requires a future, valid time range.
- Success `200`: `data` contains the updated request. Approval reserves the
  selected slot; rejection leaves it available; rescheduling creates a proposal
  that the student must accept.
- Errors: `400`, `401`, `403`, `404`, `409`, `500`.

Example:

```http
PATCH /api/supervisor/schedule-requests/{requestId}
Authorization: Bearer <token>
Content-Type: application/json

{"decision":"REJECT","note":"Jadwal tersebut bentrok dengan agenda lain."}
```

### `POST /api/student/schedule-requests/{requestId}/accept-reschedule`

- Authentication: required.
- Roles: `STUDENT`.
- Query/body: none.
- Validation: the request must belong to the caller and have status
  `RESCHEDULE_PROPOSED`; the proposed time is rechecked for conflicts.
- Success `200`: `data` contains the now-approved request using the proposed
  time.
- Errors: `401`, `403`, `404`, `409`, `500`.

Example: `POST /api/student/schedule-requests/{requestId}/accept-reschedule`.

### `POST /api/student/schedule-requests/{requestId}/decline-reschedule`

- Authentication: required.
- Roles: `STUDENT`.
- Query/body: none.
- Validation: the request must belong to the caller and have status
  `RESCHEDULE_PROPOSED`.
- Success `200`: `data` contains the cancelled request. The original slot is
  released so the student can make another request.
- Errors: `401`, `403`, `404`, `409`, `500`.

Example: `POST /api/student/schedule-requests/{requestId}/decline-reschedule`.

## Target dates — US-10

### `GET /api/supervision/targets`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Optional query: `supervisionId` (UUID). Supervisors can use it to filter to
  one of their assigned students. Students always receive only their own
  supervision's targets.
- Success `200`: `data` is an array of target dates with creator and student
  summary.
- Errors: `400`, `401`, `403`, `404`, `500`.

Examples: `GET /api/supervision/targets` for a student, or
`GET /api/supervision/targets?supervisionId={supervisionId}` for a supervisor.

### `POST /api/supervision/targets`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Request body for a student:

```json
{
  "title": "Mengumpulkan revisi bab 2",
  "targetAt": "2027-01-25T17:00:00+07:00"
}
```

- Request body for a supervisor: same fields plus the `supervisionId` UUID of
  an assigned student.
- Validation: title is 3–160 characters; `targetAt` is a future, timezone-aware
  ISO 8601 timestamp; students cannot supply `supervisionId`; supervisors may
  only target their own assigned students.
- Success `201`: `data` contains the created target.
- Errors: `400`, `401`, `403`, `404`, `500`.

Example for a supervisor:

```http
POST /api/supervision/targets
Authorization: Bearer <token>
Content-Type: application/json

{"supervisionId":"30000000-0000-0000-0000-000000000010","title":"Review bab 2","targetAt":"2027-01-25T17:00:00+07:00"}
```

Creating a target creates in-app reminders for both assigned parties. Each
reminder becomes visible 24 hours before `targetAt`; if the deadline is less
than 24 hours away, it is visible immediately.

### `PATCH /api/supervision/targets/{targetId}`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Request body:

```json
{
  "title": "Mengumpulkan revisi bab 2",
  "targetAt": "2027-01-26T17:00:00+07:00"
}
```

- Validation: same title/date rules as creation; only the target's creator may
  update it, and that creator must still be a participant in the supervision.
- Success `200`: `data` contains the updated target; unread reminders are
  rescheduled to 24 hours before the new deadline.
- A completed target cannot be changed and returns `409 Conflict`.
- Errors: `400`, `401`, `403`, `404`, `409`, `500`.

Example: `PATCH /api/supervision/targets/{targetId}` with the target body
shown above (without `supervisionId`).

### `PATCH /api/supervision/targets/{targetId}/complete`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Request body/query: none.
- Validation: caller must belong to the target's supervision. Completion is
  one-way; calling the endpoint again for an already completed target returns
  its current state without creating another audit entry.
- Success `200`: `data` contains the target with `status: "COMPLETED"` and an
  ISO 8601 `completedAt` timestamp.
- Errors: `401`, `403`, `404`, `409`, `500`.

Example:

```http
PATCH /api/supervision/targets/{targetId}/complete
Authorization: Bearer <token>
```

Completing a target removes its unread deadline reminders, including reminders
whose 24-hour availability time has already passed. Read notification records
are preserved. Updates to completed targets return `409 Conflict`.

### `DELETE /api/supervision/targets/{targetId}`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Query/body: none.
- Validation: only the creator may delete the target; its deadline reminders
  are removed with it.
- Success `200`: `data` is `{}`.
- Errors: `401`, `403`, `404`, `500`.

Example: `DELETE /api/supervision/targets/{targetId}`.

## In-app notifications — US-10

### `GET /api/notifications`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Query: none.
- Success `200`: `data` is the caller's unread notifications whose `availableAt`
  has passed, ordered newest first. Deadline reminders are excluded when their
  target is completed. Schedule requests/responses are visible immediately;
  open-target reminders become visible at the configured 24-hour lead time.
- Errors: `401`, `403`, `500`.

Example: `GET /api/notifications`.

### `PATCH /api/notifications/{notificationId}/read`

- Authentication: required.
- Roles: `STUDENT`, `SUPERVISOR`.
- Query/body: none.
- Validation: only the notification owner may mark an active notification as
  read.
- Success `200`: `data` contains the notification with its `readAt` timestamp.
- Errors: `401`, `403`, `404`, `500`.

Example: `PATCH /api/notifications/{notificationId}/read`.

## Consistency and delivery notes

- Slot and schedule writes run in serializable database transactions. Relevant
  writes include audit records and in-app notification rows in the same
  transaction. PostgreSQL constraints also enforce valid time ranges and
  prevent multiple active requests for the same slot.
- Email delivery is not configured in this repository; Sprint 2 notifications
  are in-app only. The client can retrieve active notifications by polling
  `GET /api/notifications`; no push/websocket delivery is implemented.
- US-10 feedback notifications are dependent on the US-12 feedback workflow by
  product decision. The trigger is not implemented in this sprint because
  that workflow does not exist on the backend yet.
