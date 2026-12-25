# DareChat

DareChat is being organized as a single repository for the app's frontend, backend, database schema, documentation, and tests.

## Repository layout

- `frontend/` — Android/Web client source
- `backend/` — API server source
- `database/` — schema, migrations, and seed data
- `docs/` — architecture and setup documentation
- `tests/` — automated tests

## Current status

This repository currently contains the project scaffold only. The original client source and backend source still need to be added and verified. An APK can help inspect the packaged client, but it does not contain the original backend source code or server-side database.

## Setup

1. Add the verified frontend and backend source.
2. Configure local environment values using `.env.example`.
3. Apply database migrations using the documented database workflow.
4. Run the tests before deployment.

Never commit real API keys, passwords, database URLs, signing keys, or production secrets.
