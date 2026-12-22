# SITA architecture

- `frontend/` contains the React, TypeScript, and Vite application. During
  local development Vite proxies `/api` and `/auth` to the backend.
- `backend/` contains the Node.js and TypeScript API, Prisma schema, migrations,
  and synthetic seed script.
- PostgreSQL is the local development database and can be replaced with a
  Supabase PostgreSQL connection through environment variables.
- `docker-compose.yml` starts PostgreSQL and the backend API.

## Authentication and authorization

The frontend authenticates with `POST /auth/login`, keeps the returned Bearer
token for authenticated API requests, and loads the current user and dashboard
route with `GET /auth/me`. Logout calls `POST /auth/logout` and clears the local
token. API responses with `401` end the frontend session; `403` responses are
shown as permission errors. Frontend navigation is a usability boundary only:
the backend enforces role permissions and data isolation.

## Frontend route map

- `/login` — shared sign-in page.
- `/dashboard/admin` — admin overview, with user, audit, and supervision
  management routes nested under it.
- `/dashboard/lecturer` — the authenticated supervisor's assigned students.
- `/dashboard/student` — the authenticated student's supervision and thesis
  title.

The API is the source of truth for users, audit records, assignments, titles,
and title status. The frontend does not create local replacement data.

## Relevant API routes

- `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`
- `GET /api/admin/overview`
- `GET|POST /api/admin/users`, `GET|PATCH|DELETE /api/admin/users/:id`
- `GET /api/audit/logs` (read-only)
- `GET|POST /api/admin/supervisions`,
  `PATCH /api/admin/supervisions/:id/title`
- `GET /api/lecturer/students`, `GET /api/student/supervision`
- Sprint 2 scheduling APIs: `/api/supervisor/availability`,
  `/api/student/availability`, `/api/student/schedule-requests`,
  `/api/supervisor/schedule-requests`, `/api/supervision/targets`, and
  `/api/notifications`

Protected API requests use `Authorization: Bearer <token>`. See the backend
route controllers and validation modules for request and response contracts.
See [docs/api/scheduling.md](api/scheduling.md) for the Sprint 2 endpoint
contract, payloads, role access, validation, and error responses.
