# DareChat Backend (reconstructed starter)

> This is a newly written backend foundation based on features visible or inferred from the packaged DareChat client. It is NOT recovered original server source code. Verify every route and response against the actual client before connecting or deploying it.

## Stack
- Node.js + Express + TypeScript
- PostgreSQL (pg)
- JWT authentication
- bcryptjs password hashing
- Zod request validation
- Helmet, CORS, and rate limiting

## Implemented routes
| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | Checks API and database connectivity |
| POST | /api/auth/register | Creates an account |
| POST | /api/auth/login | Authenticates with email/password |
| GET | /api/auth/me | Returns the signed-in user's profile |
| GET | /api/users/:userId | Looks up a public user profile |
| GET | /api/conversations | Lists conversations for the signed-in user |
| POST | /api/conversations | Creates or reuses a one-to-one conversation |
| GET | /api/conversations/:conversationId/messages | Lists messages in a conversation |
| POST | /api/conversations/:conversationId/messages | Sends a message |

Protected routes require Authorization: Bearer <token>.

## Setup
1. Install Node.js 20 or newer and PostgreSQL.
2. From this directory run npm install.
3. Create a PostgreSQL database and apply ../database/schema.sql.
4. Copy .env.example to .env and fill in local values.
5. Run npm run dev for development.
6. Run npm run typecheck and npm run build before deployment.

Never commit .env, database passwords, JWT secrets, API keys, or production credentials.

## Not implemented / not verified
This starter does not yet include realtime sockets, push notifications, media upload, message delivery/read receipts, group chats, password reset, email verification, moderation/reporting, or production deployment. It has not been validated against the original DareChat server or client. Do not treat it as a production-ready replacement until integration tests and security review pass.