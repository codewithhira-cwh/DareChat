import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { db } from "./config/db";
import { AuthRequest, requireAuth } from "./middleware/auth";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN?.split(",").map((value) => value.trim()) ?? false,
  credentials: true
}));
app.use(express.json({ limit: "32kb" }));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false });
const asyncRoute = (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { void handler(req, res).catch(next); };

const registerSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(10).max(72)
});
const loginSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(72)
});
const messageSchema = z.object({ content: z.string().trim().min(1).max(5000) });

function issueToken(userId: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  return jwt.sign({}, secret, { subject: userId, expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"] });
}

app.get("/api/health", asyncRoute(async (_req, res) => {
  await db.query("SELECT 1");
  res.json({ ok: true, service: "darechat-api", database: "connected" });
}));

app.post("/api/auth/register", authLimiter, asyncRoute(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });

  const { username, email, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const result = await db.query(
      "INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email, created_at",
      [username, email, passwordHash]
    );
    const user = result.rows[0];
    return res.status(201).json({ user, token: issueToken(user.id) });
  } catch (error: any) {
    if (error?.code === "23505") return res.status(409).json({ error: "Email or username already exists" });
    throw error;
  }
}));

app.post("/api/auth/login", authLimiter, asyncRoute(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid email or password" });

  const result = await db.query("SELECT id, username, email, password_hash FROM users WHERE email = $1", [parsed.data.email]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  return res.json({
    user: { id: user.id, username: user.username, email: user.email },
    token: issueToken(user.id)
  });
}));

app.get("/api/auth/me", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const result = await db.query(
    "SELECT id, username, email, display_name, avatar_url, bio, created_at FROM users WHERE id = $1",
    [req.userId]
  );
  if (!result.rows[0]) return res.status(404).json({ error: "User not found" });
  return res.json({ user: result.rows[0] });
}));

app.get("/api/users/:userId", requireAuth, asyncRoute(async (req, res) => {
  const result = await db.query(
    "SELECT id, username, display_name, avatar_url, bio, created_at FROM users WHERE id = $1",
    [req.params.userId]
  );
  if (!result.rows[0]) return res.status(404).json({ error: "User not found" });
  return res.json({ user: result.rows[0] });
}));

app.get("/api/conversations", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const result = await db.query(
    `SELECT c.id, c.created_at,
      COALESCE(json_agg(json_build_object('id', u.id, 'username', u.username, 'displayName', u.display_name))
        FILTER (WHERE u.id IS NOT NULL), '[]') AS participants,
      (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
     FROM conversations c
     JOIN conversation_participants mine ON mine.conversation_id = c.id AND mine.user_id = $1
     LEFT JOIN conversation_participants cp ON cp.conversation_id = c.id
     LEFT JOIN users u ON u.id = cp.user_id
     GROUP BY c.id ORDER BY c.created_at DESC`,
    [req.userId]
  );
  return res.json({ conversations: result.rows });
}));

app.post("/api/conversations", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const schema = z.object({ participantId: z.string().uuid() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || parsed.data.participantId === req.userId) {
    return res.status(400).json({ error: "A valid, different participantId is required" });
  }
  const participant = await db.query("SELECT id FROM users WHERE id = $1", [parsed.data.participantId]);
  if (!participant.rowCount) return res.status(404).json({ error: "User not found" });

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      `SELECT c.id FROM conversations c
       JOIN conversation_participants a ON a.conversation_id = c.id AND a.user_id = $1
       JOIN conversation_participants b ON b.conversation_id = c.id AND b.user_id = $2
       WHERE (SELECT COUNT(*) FROM conversation_participants x WHERE x.conversation_id = c.id) = 2
       LIMIT 1`,
      [req.userId, parsed.data.participantId]
    );
    let conversationId = existing.rows[0]?.id;
    if (!conversationId) {
      const created = await client.query("INSERT INTO conversations DEFAULT VALUES RETURNING id");
      conversationId = created.rows[0].id;
      await client.query(
        "INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)",
        [conversationId, req.userId, parsed.data.participantId]
      );
    }
    await client.query("COMMIT");
    return res.status(201).json({ conversationId });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.get("/api/conversations/:conversationId/messages", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const membership = await db.query(
    "SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2",
    [req.params.conversationId, req.userId]
  );
  if (!membership.rowCount) return res.status(404).json({ error: "Conversation not found" });
  const result = await db.query(
    `SELECT m.id, m.sender_id, u.username AS sender_username, m.content, m.created_at
     FROM messages m JOIN users u ON u.id = m.sender_id
     WHERE m.conversation_id = $1 ORDER BY m.created_at ASC LIMIT 100`,
    [req.params.conversationId]
  );
  return res.json({ messages: result.rows });
}));

app.post("/api/conversations/:conversationId/messages", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Message must contain 1–5000 characters" });
  const membership = await db.query(
    "SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2",
    [req.params.conversationId, req.userId]
  );
  if (!membership.rowCount) return res.status(404).json({ error: "Conversation not found" });
  const result = await db.query(
    "INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id, conversation_id, sender_id, content, created_at",
    [req.params.conversationId, req.userId, parsed.data.content]
  );
  return res.status(201).json({ message: result.rows[0] });
}));

app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error.message);
  return res.status(500).json({ error: "Internal server error" });
});
