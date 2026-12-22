# SITA Sprint 2 Scheduling API

All timestamps use ISO 8601 with timezone. Protected requests require
`Authorization: Bearer <access-token>`.

## Availability

- `GET /api/supervisor/availability`
- `POST /api/supervisor/availability`
- `PATCH /api/supervisor/availability/{slotId}`
- `DELETE /api/supervisor/availability/{slotId}`
- `GET /api/student/availability`

Create or update availability with:

```json
{
  "startsAt": "2027-01-20T09:00:00+07:00",
  "endsAt": "2027-01-20T10:00:00+07:00"
}
```

Only future, non-overlapping ranges owned by the supervisor are accepted.
Booked or active slots cannot be updated or deleted.

## Schedules

- `POST /api/student/schedule-requests`
- `GET /api/student/schedule-requests`
- `GET /api/supervisor/schedule-requests`
- `PATCH /api/student/schedule-requests/{scheduleId}`
- `PATCH /api/supervisor/schedule-requests/{scheduleId}`

Create by selecting a slot:

```json
{
  "availabilitySlotId": "30000000-0000-0000-0000-000000000006",
  "topic": "Review bab metodologi"
}
```

Or create with an agreed time:

```json
{
  "startsAt": "2027-01-20T09:00:00+07:00",
  "endsAt": "2027-01-20T10:00:00+07:00",
  "topic": "Review bab metodologi"
}
```

Update with:

```json
{
  "startsAt": "2027-01-20T13:00:00+07:00",
  "endsAt": "2027-01-20T14:00:00+07:00",
  "topic": "Review bab metodologi"
}
```

The result is a simple recorded schedule. The formal `APPROVE`, `REJECT`,
`RESCHEDULE_PROPOSED`, accept-reschedule, and decline-reschedule workflows
are not exposed. Legacy data values remain for database compatibility.

## Targets

- `GET /api/supervision/targets`
- `POST /api/supervision/targets`
- `PATCH /api/supervision/targets/{targetId}`
- `PATCH /api/supervision/targets/{targetId}/complete`
- `DELETE /api/supervision/targets/{targetId}`

Create a target:

```json
{
  "title": "Mengumpulkan revisi bab 2",
  "targetAt": "2027-01-25T17:00:00+07:00"
}
```

A supervisor may include `supervisionId` for an assigned student.

## Notifications

- `GET /api/notifications`
- `PATCH /api/notifications/{notificationId}/read`

Target reminders are visible 24 hours before the deadline and are removed
when the target is completed.
