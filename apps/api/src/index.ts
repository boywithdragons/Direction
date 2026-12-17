import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { config as loadDotEnv } from "dotenv";
import { openDatabase } from "@direction/database";
import { createApiServer } from "./server";

const envPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../.env",
);
if (existsSync(envPath)) loadDotEnv({ path: envPath });

export { createApiServer } from "./server";
export type { ApiServerHandle, ApiServerOptions } from "./server";

function databasePath(): string {
  const configuredPath = process.env.DIRECTION_DB_PATH;
  if (configuredPath) {
    return configuredPath === ":memory:" ? configuredPath : resolve(configuredPath);
  }

  const dataHome =
    process.env.LOCALAPPDATA ??
    process.env.XDG_DATA_HOME ??
    join(homedir(), ".local", "share");
  return join(dataHome, "Direction", "direction.db");
}

function apiPort(): number {
  const configuredPort = process.env.DIRECTION_API_PORT ?? "4317";
  const port = Number(configuredPort);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new RangeError("DIRECTION_API_PORT must be an integer from 1 to 65535");
  }
  return port;
}

function allowedOrigins(): readonly string[] | undefined {
  const configuredOrigins = process.env.DIRECTION_ALLOWED_ORIGINS;
  if (configuredOrigins === undefined) return undefined;
  const origins = configuredOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (origins.length === 0) {
    throw new TypeError("DIRECTION_ALLOWED_ORIGINS must contain at least one origin");
  }
  return origins;
}

async function start(): Promise<void> {
  const port = apiPort();
  const origins = allowedOrigins();
  const filePath = databasePath();
  if (filePath !== ":memory:") {
    mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
    process.umask(0o077);
  }

  const database = openDatabase(filePath);
  let api: ReturnType<typeof createApiServer>;
  try {
    if (filePath !== ":memory:" && process.platform !== "win32") {
      chmodSync(filePath, 0o600);
    }
    api = createApiServer({ database, allowedOrigins: origins });
    await new Promise<void>((resolveListen, rejectListen) => {
      api.server.once("error", rejectListen);
      api.server.listen(port, "127.0.0.1", resolveListen);
    });
  } catch (error) {
    if (database.open) database.close();
    throw error;
  }
  console.info("DIRECTION local API listening on 127.0.0.1");
  console.info(`Configured job sources: Greenhouse=${process.env.DIRECTION_GREENHOUSE_BOARDS ? "yes" : "no"}, Lever=${process.env.DIRECTION_LEVER_COMPANIES ? "yes" : "no"}, Sheets=${process.env.GOOGLE_SHEETS_ID && process.env.GOOGLE_ACCESS_TOKEN ? "yes" : "no"}`);
  console.info(
    `Enter this one-time browser pairing code within 10 minutes: ${api.pairingCode}`,
  );
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    void api.close().catch(() => {
      console.error("DIRECTION API shutdown failed");
      process.exitCode = 1;
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  void start().catch((error: unknown) => {
    console.error(
      "DIRECTION API failed to start",
      error instanceof Error ? error.message : "Unknown error",
    );
    process.exitCode = 1;
  });
}
