# Lead Tracker

A small app to keep track of sales leads. You can add a lead, move it through statuses (new, contacted, qualified, won, lost), and search or filter the list.

**Live URL:** _not deployed yet_

**Stack:** React + TypeScript (Vite), Go, PostgreSQL

## Architecture

```
Browser ── React app ── /api ──> Go server ──> PostgreSQL
```

In production a single Go binary serves both the API and the built React files, so there is one URL and no CORS setup. In development Vite serves the frontend and proxies `/api` to the Go server.

```
backend/
  main.go        startup, static files, graceful shutdown
  handlers.go    routes, request parsing, responses
  lead.go        lead type and validation
  store.go       SQL queries
  schema.sql     table and indexes, applied on startup
frontend/src/
  App.tsx        list state: search, filter, paging
  LeadDialog.tsx modal wrapper around <dialog>
  LeadForm.tsx   create form
  LeadTable.tsx  table with the status dropdown
  api.ts         typed fetch calls
```

### API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/leads` | optional `q`, `status`, `page`, `limit` (max 100) |
| POST | `/api/leads` | `name`, `email`, `phone`, optional `status` |
| PATCH | `/api/leads/{id}/status` | `{"status": "won"}` |
| GET | `/healthz` | also checks the database |

`q` matches any part of the name, email or phone. Validation errors come back as `{"error": "...", "fields": {"email": "..."}}`.

## Setup

### With Docker

```sh
docker compose up --build
```

Open http://localhost:8080.

### Without Docker for the app

You need Go 1.25+, Node 22+ and PostgreSQL. If you don't have Postgres locally, `docker compose up -d db` starts one with the credentials below.

```sh
# terminal 1
cd backend
export DATABASE_URL="postgres://leads:leads@localhost:5432/leads?sslmode=disable"
go run .

# terminal 2
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

| Variable | Required | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string |
| `PORT` | no | defaults to 8080 |
| `STATIC_DIR` | no | folder with the built frontend, set in the Docker image |

### Tests

```sh
cd backend && go test ./...
cd frontend && npm test
```

The store tests run real SQL and are skipped unless `TEST_DATABASE_URL` is set. Point it at a separate database, because they truncate the `leads` table:

```sh
docker compose exec db createdb -U leads leads_test
export TEST_DATABASE_URL="postgres://leads:leads@localhost:5432/leads_test?sslmode=disable"
```

GitHub Actions runs both suites, with Postgres, and builds the Docker image on every push to `main`.

## Deployment

`render.yaml` describes the web service and the database for [Render](https://render.com).

1. Push the repo to GitHub.
2. In Render choose **New > Blueprint** and select the repo.
3. Apply it. Render builds the Dockerfile, creates the database and sets `DATABASE_URL`.

The table is created when the server first starts. Free web services sleep when idle, so the first request can be slow, and free databases expire after a limited time.

Any other host that runs a Docker image works too, as long as `DATABASE_URL` is set.

## Trade-offs

- **No login.** It wasn't in the requirements, so anyone with the URL can see and edit leads. Don't put real customer data in the public deployment.
- **Email is unique**, ignoring case. This stops the same lead being added twice, but two people can't share an address.
- **Validation lives only in the backend.** There is one set of rules, at the cost of a request to see an error.
- **Search uses `ILIKE '%term%'`**, which scans the table. That is fine for thousands of leads, not for millions.
- **Offset paging** is simple and gives page numbers, but slows down on very deep pages.
- **Schema is one `CREATE TABLE IF NOT EXISTS` file.** Enough for one table; it can't handle later column changes.
- **Plain `net/http` and SQL** instead of a framework and ORM, since there are only a few routes and queries.

## Future improvements

- Login and per-user leads
- Edit and delete leads, notes, and a status history
- Proper migrations (goose or golang-migrate)
- `pg_trgm` index for faster search
- CSV import and export
- Browser end-to-end tests
