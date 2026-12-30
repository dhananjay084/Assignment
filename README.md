# Lead Tracker

A full-stack lead management application designed to simplify
sales lead tracking, status management, and lead discovery
through a clean and responsive user interface.

The application provides a lightweight, maintainable architecture
with a focus on performance, data integrity, usability, and
deployment simplicity.

**Live URL:** https://lead-tracker-1lyw.onrender.com

**Technology Stack:** React, TypeScript, Vite, Go, PostgreSQL

## Features

- Create and manage sales leads.
- Track leads through different lifecycle stages:
  - New
  - Contacted
  - Qualified
  - Won
  - Lost
- Search leads by name, email, or phone number.
- Filter leads by status.
- Server-side pagination.
- Responsive user interface.
- Side-panel lead creation form.
- Success and error feedback for user actions.
- Backend validation and structured error responses.
- Database health monitoring.
- Docker-based deployment support.
- Automated testing and CI workflows.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Backend | Go, net/http |
| Database | PostgreSQL |
| Database Driver | pgx |
| Styling | CSS |
| Containerization | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Deployment | Render |

## Architecture

The application follows a lightweight client-server architecture
with a clear separation between presentation, business logic,
and data persistence.

```text
Browser
   |
   v
React + TypeScript
   |
   | REST API
   v
Go Backend
   |
   | pgx / SQL
   v
PostgreSQL
```

In production, a single Go binary serves both the REST API and
the compiled React application. This simplifies deployment,
reduces infrastructure requirements, and eliminates the need
for cross-origin configuration.

During development, Vite serves the frontend and proxies API
requests to the Go backend.

## Project Structure

```text
backend/
├── main.go          Application startup and server configuration
├── handlers.go      API routes and request handling
├── lead.go          Lead model and validation
├── store.go         Database operations and SQL queries
└── schema.sql       Database schema and indexes

frontend/
└── src/
    ├── App.tsx          Application state and lead management
    ├── LeadDialog.tsx   Lead creation side panel
    ├── LeadForm.tsx     Lead creation form
    ├── LeadTable.tsx    Lead listing and status management
    └── api.ts          Typed API communication
```

## API Documentation

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/leads` | Retrieve leads with search, filtering, and pagination |
| POST | `/api/leads` | Create a new lead |
| PATCH | `/api/leads/{id}/status` | Update lead status |
| GET | `/healthz` | Check application and database health |

### Query Parameters

The lead listing endpoint supports the following optional
query parameters:

| Parameter | Description |
| --- | --- |
| `q` | Search by name, email, or phone |
| `status` | Filter leads by status |
| `page` | Requested page number |
| `limit` | Number of records per page, maximum 100 |

### Create Lead

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "9876543210",
  "status": "new"
}
```

The status field is optional.

### Update Lead Status

```json
{
  "status": "won"
}
```

### Validation Error Response

```json
{
  "error": "please check the form",
  "fields": {
    "email": "Enter a valid email"
  }
}
```

## Getting Started

### Prerequisites

- Go 1.25+
- Node.js 22+
- PostgreSQL
- Docker and Docker Compose (optional)

### Running with Docker

Build and start the application:

```sh
docker compose up --build
```

Access the application at:

http://localhost:8080

### Running Locally

If PostgreSQL is not installed locally, start the database
container:

```sh
docker compose up -d db
```

Start the backend:

```sh
cd backend

export DATABASE_URL="postgres://leads:leads@localhost:5432/leads?sslmode=disable"

go run .
```

Start the frontend in a separate terminal:

```sh
cd frontend

npm install
npm run dev
```

Access the frontend at:

http://localhost:5173

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `PORT` | No | Backend server port, defaults to 8080 |
| `STATIC_DIR` | No | Directory containing compiled frontend assets |
| `TEST_DATABASE_URL` | No | Dedicated database connection for integration tests |

## Engineering Decisions

### Lightweight Backend Architecture

Go's standard `net/http` package was selected instead of an
external framework to minimize dependencies and maintain a
straightforward request-handling architecture.

### Database Access

PostgreSQL is accessed using pgx and parameterized SQL queries.
This provides direct control over database operations without
introducing unnecessary ORM abstractions.

### Data Integrity

Lead statuses are validated at both the application and
database levels. Email uniqueness is enforced without
case sensitivity to prevent duplicate lead records.

### Search and Filtering

Search functionality supports partial matching across lead
names, email addresses, and phone numbers.

Phone numbers are normalized before storage to ensure
consistent search results.

SQL wildcard characters are escaped to prevent unintended
search behavior.

### Pagination

Server-side pagination limits the number of records returned
per request, improving response size and frontend performance.

### Deployment Architecture

The production frontend is served directly by the Go backend,
allowing the application to run as a single deployable service.

## Testing

The application includes backend and frontend tests covering
core functionality and validation scenarios.

### Backend Tests

```sh
cd backend
go test ./...
```

### Frontend Tests

```sh
cd frontend
npm test
```

### Database Integration Tests

Database integration tests execute SQL queries against a real
PostgreSQL instance.

Create a dedicated test database:

```sh
docker compose exec db createdb -U leads leads_test
```

Configure the test database connection:

```sh
export TEST_DATABASE_URL="postgres://leads:leads@localhost:5432/leads_test?sslmode=disable"
```

Run the backend tests:

```sh
cd backend
go test ./...
```

**Important:** Integration tests truncate the leads table.
Always use a dedicated test database.

### Validation and Quality Assurance

- Backend API and validation testing.
- PostgreSQL integration testing.
- Frontend component testing.
- TypeScript type checking.
- Production build verification.
- Desktop and mobile responsiveness testing.
- Error handling and server unavailability testing.

## Continuous Integration

GitHub Actions is configured to automate project validation
on every push to the `main` branch.

The workflow includes:

- Backend test execution.
- PostgreSQL integration tests.
- Frontend test execution.
- Docker image build verification.

## Deployment

The application includes a `render.yaml` blueprint for
deployment on Render.

### Deploy on Render

1. Push the project repository to GitHub.
2. Sign in to Render.
3. Select **New > Blueprint**.
4. Connect the GitHub repository.
5. Apply the blueprint.
6. Wait for the application and database provisioning.

Render builds the Docker image, provisions PostgreSQL, and
configures the required database connection.

The database schema is initialized when the backend starts.

The application can also be deployed to any infrastructure
that supports Docker and PostgreSQL.

Free hosting plans may introduce cold starts and database
retention limitations.

## Current Limitations and Trade-offs

The following decisions were made to maintain a focused
implementation aligned with the current project scope.

| Area | Current Approach | Consideration |
| --- | --- | --- |
| Authentication | No authentication | Public deployments should not contain sensitive customer data |
| Email uniqueness | Case-insensitive unique email | Multiple leads cannot share an email address |
| Validation | Backend-driven validation | Validation feedback requires an API request |
| Search | PostgreSQL `ILIKE` | Suitable for smaller datasets; larger datasets may require additional indexing |
| Pagination | Offset-based pagination | Deep pagination may become less efficient |
| Database schema | Startup schema initialization | Future schema changes require a migration strategy |
| Dependencies | Standard Go HTTP package and SQL | Reduced complexity for the current application scope |

## Future Improvements

- Authentication and authorization.
- User-specific lead management.
- Role-based access control.
- Lead editing and deletion.
- Lead notes and activity history.
- Lead status change history.
- Database migrations using Goose or golang-migrate.
- PostgreSQL trigram indexes for scalable search.
- CSV import and export.
- Browser-based end-to-end testing.
- Sales analytics and reporting dashboard.

## Development Approach

The project follows a pragmatic engineering approach focused
on simplicity, maintainability, and clear separation of
responsibilities.

Technical decisions prioritize the current application
requirements while allowing future improvements without
introducing unnecessary architectural complexity.

The implementation was reviewed against the assignment
requirements, with particular attention to functionality,
data integrity, user experience, testing, and deployment
readiness.

## AI Usage

Details regarding AI-assisted development, code optimization,
testing, and technical review are documented separately in
[AGENT.md](./AGENT.md).