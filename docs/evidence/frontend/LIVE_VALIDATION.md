# Frontend Live Validation

## Environment

- Date: 2026-12-30
- Frontend: Vite at `http://127.0.0.1:5173`
- Backend: Docker Compose backend at `http://127.0.0.1:3000`
- Database: PostgreSQL 16 Docker container
- Seed account: `admin@sita.example`

## Verified

- Backend health: HTTP 200, database connected.
- Login API: HTTP 200 for seeded admin account.
- Frontend login page loads.
- Admin login redirects to `/dashboard/admin`.
- Admin dashboard loads data from live API:
  - 5 students;
  - 3 supervisors;
  - 5 supervision assignments;
  - 3 audit entries.
- Admin dashboard UI was captured in the browser.
- Seeded student, supervisor, and admin role logins were verified.
- Student timeline API returned live supervision data and 50% progress.
- Supervisor timeline API returned live role-scoped timeline data.
- Admin timeline API returned 5 supervision timelines.
- Student sessions, documents, and revisions APIs returned live empty arrays.
- Logbook export API returned a valid PDF signature (`%PDF-1.4`) with live backend.
- Student live flow verified:
  - session form create and live list;
  - document upload from a temporary valid PDF;
  - document comment creation.
- Supervisor live flow verified:
  - student detail loads with real timeline/session data;
  - session verification changes status and increments verified-session count.
- Browser screenshots were captured for:
  - student dashboard;
  - lecturer dashboard;
  - lecturer student detail;
  - verified session;
  - student session success;
  - document/comment success.

## Not yet verified

- Student, supervisor, and cross-role flows.
- Mobile/responsive viewport checks.
- Loading, empty, error, upload/download, comments, revisions, PDF export, and timeline flows with authenticated roles.
- Supabase private storage.
- Authenticated student/supervisor dashboard screenshots.
- Mobile/responsive viewport checks.

## Screenshot

The admin dashboard was captured from the running browser session. The screenshot is not fabricated and must be retained/exported by the user or CI artifact process if required as a permanent repository artifact.
