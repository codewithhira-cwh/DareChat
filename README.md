# DareChat

DareChat is organized as one repository for the client, a reconstructed API starter, and database schema.

## Repository layout
- frontend/ — original client source files (pending extraction and upload)
- android/ — Android package resources (pending extraction and upload)
- backend/ — newly written Node.js, Express, TypeScript API starter
- database/ — PostgreSQL schema

## Important source-code note
The backend in this repository is NOT the original DareChat server source recovered from the APK. It is a reconstructed starter based on likely chat-app requirements and API behavior inferred from the packaged client. Its routes and data contracts must be checked against the actual app before integration.

The APK contains compiled Android code and packaged client assets; it does not include the original server project or live database.

See backend/README.md for setup and route documentation.

## Security
Never commit real API keys, passwords, database URLs, signing keys, JWT secrets, or production credentials.