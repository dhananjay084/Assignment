# AI Usage

## Tools

Claude Code — used as a development assistant for implementation
support, code review, optimization, testing, and documentation.

## Prompts

Main prompts, summarised:

1. Review the project architecture and suggest improvements
   for maintainability and performance.
2. Suggest UI/UX improvements, responsive layouts, and
   subtle animations.
3. Review API validation, error handling, and database queries.
4. Assist with generating test cases and identifying edge cases.
5. Review deployment configurations and production readiness.
6. Validate the finished project against the assignment brief.

## AI-assisted Sections

AI was used to assist with:

- Code review and performance optimization.
- Implementation support and code improvements.
- Backend and frontend test cases.
- SQL query optimization and validation.
- Error handling and edge case identification.
- Docker and CI/CD configuration review.
- Technical documentation improvements.

## Developer Contributions

The developer was responsible for:

- Technology stack selection.
- Project architecture and technical direction.
- Backend API and database design requirements.
- Frontend structure and application workflows.
- Business logic and validation requirements.
- UI/UX design decisions.
- Reviewing and validating AI-assisted code.
- Local setup, debugging, and functional testing.
- Final implementation review and requirement verification.

## Key Engineering Decisions

| Decision | Reason |
| --- | --- |
| `net/http` instead of Gin or Echo | Lightweight architecture with minimal dependencies |
| pgx with plain SQL, no ORM | Better query control and simpler implementation |
| Go serves the React build | Simplified deployment and no additional CORS configuration |
| React with TypeScript | Type safety and maintainable frontend architecture |
| Fixed status values with database validation | Ensures data consistency and integrity |
| Phone number normalization | Consistent storage and accurate search results |
| `%` and `_` escaped in search | Prevents unintended wildcard matching |
| Separate handler and database tests | Reliable testing of API logic and database operations |

## Testing

- Backend unit and integration tests.
- Database testing with PostgreSQL 16.
- Frontend component tests and TypeScript validation.
- Production build verification.
- Manual functional testing on desktop and mobile screens.
- Error handling and server unavailability testing.
- GitHub Actions workflow and Docker build verification.

## Summary

The project followed a developer-directed engineering approach.
AI was used as a supporting tool for implementation assistance,
code optimization, testing, and technical review.

Architectural direction, design requirements, implementation
decisions, and final validation were managed by the developer.