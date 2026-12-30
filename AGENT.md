# AI usage

## Tools

Claude Code (Claude Opus 5.6) in VS Code.

## Prompts

Main prompts, summarised:

1. Build the Lead Tracker from the assignment brief with a Go backend, React + TypeScript and PostgreSQL. Keep the code simple and readable, with comments only where they're needed.
2. Improve the design: warm, light colours, no gradients, and subtle slide-in animations.
3. Move the lead form into a side panel, and show a success or error message for every action.
4. Check the finished project against every point in the brief.

## AI-generated sections

The code, tests, deployment config and docs were generated with Claude Code:

- Go API, SQL and schema
- React components and CSS
- Backend and frontend tests
- Dockerfile, compose file, Render blueprint and CI workflow
- README and this file

## Manually written sections

No code was written by hand. My part was choosing Go, setting the code style, directing the design, and running and reviewing the app locally.

## Key engineering decisions

Suggested by Claude Code during the build.

| Decision | Reason |
| --- | --- |
| `net/http` instead of Gin or Echo | Go's router handles methods and path params, which is all four routes need |
| pgx with plain SQL, no ORM | Few queries, and the search is easier to read as SQL |
| Go serves the React build | One service to deploy and no CORS |
| Status is a fixed list, also checked in the database | Bad values can't get in, even outside the API |
| Phone stored without spaces or dashes | `98765 43210` and `9876543210` find the same lead |
| `%` and `_` escaped in search | Otherwise searching for `_` would return every lead |
| Handlers tested with a fake store, SQL tested on real Postgres | Fast tests for the HTTP rules, and the queries are actually run |

## Testing

- Go tests, including the store tests on PostgreSQL 16
- Frontend type check, production build and component tests
- Full flow in Chrome on desktop and phone sizes, including with the server offline
- GitHub Actions runs the tests and builds the Docker image on every push
