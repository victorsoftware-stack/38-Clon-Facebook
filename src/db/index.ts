import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __comunaPgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString =
    process.env.DATABASE_URL ||
    "postgresql://localhost:5432/comuna_build_placeholder";

  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  return new Pool({
    connectionString,
    max: process.env.NODE_ENV === "production" ? 5 : 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? false : { rejectUnauthorized: true },
  });
}

export function getPool(): Pool {
  if (!globalThis.__comunaPgPool) {
    globalThis.__comunaPgPool = createPool();
  }
  return globalThis.__comunaPgPool;
}

export const db = drizzle(getPool(), { schema });
