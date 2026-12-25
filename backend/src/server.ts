import "dotenv/config";
import { app } from "./app";

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(`DareChat API listening on port ${port}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
