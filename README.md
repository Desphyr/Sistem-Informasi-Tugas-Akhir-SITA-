# Sistem Informasi Tugas Akhir (SITA)

Sistem Informasi Tugas Akhir (SITA) provides role-based portals for administrators,
supervisors, and students. The repository contains a React/TypeScript frontend,
a Node.js/TypeScript API, Prisma ORM, PostgreSQL, and Docker Compose.

## Repository structure

Before US-00, the repository contained only `README.md`. The initial structure
is now:

```text
.
├── backend/
│   ├── prisma/       # schema, migrations, and seed
│   └── src/          # API entry point
├── docs/             # project documentation
├── frontend/         # React, TypeScript, and Vite application
├── .env.example
└── docker-compose.yml
```

## Requirements

- Node.js 20 or newer and npm
- Docker Desktop with Docker Compose

## Run locally with Docker

1. Copy `.env.example` to `.env`. The sample values are only for local
   development; do not use them in production.
2. Start the database and backend:

   ```sh
   docker compose up --build -d
   ```

3. Apply the database migration and load synthetic development data:

   ```sh
   docker compose exec backend npm run db:deploy
   docker compose exec backend npm run db:seed
   ```

4. Check the API and database connection at <http://localhost:3000/health>.

The local database is available on port `5432`. To stop the services, run
`docker compose down`. To also remove the local database volume, run
`docker compose down -v`; this deletes local database data.

## Run the backend without Docker

Start a PostgreSQL database and put its connection strings in
`backend/.env` (copy `.env.example` and change the connection-string hostname
from `db` to `localhost` for a database on the host machine). Then run:

```sh
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

The API listens on port `3000` by default. Override it with `PORT`.

## Run the frontend

Start the backend using Docker or the instructions above, then open a second
terminal:

```sh
cd frontend
npm ci
npm run dev
```

Vite serves the frontend at <http://localhost:5173> and proxies `/api` and
`/auth` requests to `http://localhost:3000`. To use another backend origin,
copy `frontend/.env.example` to `frontend/.env` and set
`VITE_API_PROXY_TARGET`. `VITE_API_BASE_URL` can be set for deployments where
the API is exposed at a separate origin. Never put backend secrets in frontend
environment variables.

Build the static frontend bundle with `npm run build` in `frontend/`.

## Supabase and Prisma

Supabase provides a PostgreSQL database; the backend accesses it through Prisma,
not through Supabase client credentials. Set `DATABASE_URL` to the Supabase
pooler connection string and `DIRECT_URL` to the direct database connection
string (or an appropriate session-mode connection) before running Prisma
migrations. Keep actual credentials in an untracked `.env` file or a secrets
manager. Never commit database passwords, API keys, or Supabase service-role
keys.

## Synthetic seed data

`npm run db:seed` creates or updates 1 administrator, 3 supervisors, 5 students,
and 5 supervision assignments. The records use reserved `.example` email
addresses and contain no real personal data. The seed can be run repeatedly
without duplicating these users or assignments. The development password is
`Password123!`; change development credentials before using any shared or
production environment.

## API overview

- `GET /health` checks that the API can reach PostgreSQL.
- `POST /auth/login`, `GET /auth/me`, and `POST /auth/logout` provide JWT
  authentication.
- `/api/admin/users` and `/api/admin/supervisions` provide admin user and
  supervisor-assignment management.
- `GET /api/audit/logs` provides the read-only, paginated audit log.
- `GET /api/lecturer/students` and `GET /api/student/supervision` provide
  role-scoped supervision data.

All protected requests use `Authorization: Bearer <token>`. The API remains the
authority for authentication, permissions, and academic data isolation.
See [docs/architecture.md](docs/architecture.md) for the component overview.
