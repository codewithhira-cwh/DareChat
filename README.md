# DareChat

DareChat is organized as a single repository for the client, API backend, database schema, documentation, and tests.

## Repository layout

- `frontend/` — Android/Web client source (to be added from the verified original client)
- `backend/` — Node.js, Express, TypeScript REST API
- `database/` — PostgreSQL schema
- `docs/` — architecture and setup documentation
- `tests/` — automated tests (to be added)

## Backend status

The initial backend foundation is now in `backend/`. It includes registration/login, JWT authentication, user profile lookup, one-to-one conversations, message APIs, validation, rate limiting, and a PostgreSQL schema.

See [backend setup instructions](backend/README.md).

## Important next steps

1. Configure a PostgreSQL database and private environment variables.
2. Install dependencies and run the TypeScript build/tests.
3. Connect the verified frontend to these API routes.
4. Add email verification, password reset, moderation/reporting, pagination, delivery/read states, real-time messaging, and automated tests before public launch.

Never commit real API keys, passwords, database URLs, signing keys, or production secrets. This backend is an initial foundation and has not yet been deployed or production-validated.
