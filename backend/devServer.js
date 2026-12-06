import { randomBytes } from "crypto";
import dotenv from "dotenv";
import { MongoMemoryServer } from "mongodb-memory-server";
import path from "path";
import { fileURLToPath } from "url";

const backendDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(backendDirectory, ".env") });
process.env.NODE_ENV ||= "development";

let memoryServer;

if (process.env.USE_IN_MEMORY_DB === "true") {
  delete process.env.MONGO_URL;
}

if (!process.env.MONGO_URL) {
  memoryServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 60_000 },
  });
  process.env.MONGO_URL = memoryServer.getUri("exammonitor");
  console.warn("MONGO_URL is unset; using temporary in-memory MongoDB. Data resets when the server stops.");
}

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  console.warn("JWT_SECRET is unset; generated a temporary development secret.");
}

if (!process.env.ADMIN_BOOTSTRAP_KEY) {
  console.warn("ADMIN_BOOTSTRAP_KEY is unset; first-admin setup is disabled.");
}

if (memoryServer) {
  const shutdown = async () => {
    await memoryServer.stop();
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

await import("./server.js");