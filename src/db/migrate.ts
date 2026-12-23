import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, getPool } from "./index";

async function main() {
  console.log("Running Drizzle migrations...");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations completed!");
}

main()
  .catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await getPool().end();
  });
