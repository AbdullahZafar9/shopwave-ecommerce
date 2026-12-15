/**
 * Local development database.
 *
 * The internship sandbox for this project points at Supabase, but a paused or
 * unreachable Supabase project should never block development, screenshots or
 * the demo. This script boots a persistent PostgreSQL cluster inside
 * `.pgdata/` on port 5433 using the `embedded-postgres` package, so
 * `npm run db:local` reproduces the exact same schema locally.
 *
 *   npm run db:local        # start (creates the cluster on first run)
 *
 * Then point DATABASE_URL / DIRECT_URL at:
 *   postgresql://postgres:postgres@localhost:5433/shopwave?schema=ecommerce
 *
 * Stop it with Ctrl+C.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import EmbeddedPostgres from "embedded-postgres";

const DATA_DIR = resolve(process.cwd(), ".pgdata");
const PORT = Number(process.env.LOCAL_DB_PORT ?? 5433);
const USER = "postgres";
const PASSWORD = "postgres";
const DATABASE = "shopwave";

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: (message) => process.stdout.write(`${message}\n`),
});

async function main() {
  const firstRun = !existsSync(resolve(DATA_DIR, "PG_VERSION"));

  if (firstRun) {
    console.log(`Initialising a new PostgreSQL cluster in ${DATA_DIR}…`);
    await pg.initialise();
  }

  console.log(`Starting PostgreSQL on port ${PORT}…`);
  await pg.start();

  try {
    await pg.createDatabase(DATABASE);
    console.log(`Created database "${DATABASE}".`);
  } catch {
    console.log(`Database "${DATABASE}" already exists.`);
  }

  console.log("");
  console.log("  Local database is ready:");
  console.log(`  postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}?schema=ecommerce`);
  console.log("");
  console.log("  Keep this terminal open. Press Ctrl+C to stop.");
}

async function shutdown() {
  console.log("\nStopping PostgreSQL…");
  try {
    await pg.stop();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch(async (error) => {
  console.error(error);
  try {
    await pg.stop();
  } catch {
    // already stopped
  }
  process.exit(1);
});

// Keep the event loop alive while Postgres runs as a child process.
setInterval(() => {}, 1 << 30);
