// Starts a throwaway Postgres with the Supabase shim and every migration applied.
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = join(here, '..', 'migrations');

export async function boot() {
  // Left for embedded-postgres to create, so it can hand it to the postgres user when we're root.
  const dir = join(tmpdir(), `sayapatri-pg-${process.pid}-${Date.now()}`);
  const port = 54000 + Math.floor(Math.random() * 900);
  const server = new EmbeddedPostgres({
    databaseDir: dir, user: 'postgres', password: 'postgres', port, persistent: false,
    createPostgresUser: process.getuid?.() === 0,   // Postgres refuses to run as root
    onLog: (m) => process.env.PGLOG && console.log(String(m)),
    onError: (m) => process.env.PGLOG && console.error(String(m)),
  });
  const stop = async () => {
    await server.stop().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    await server.initialise();
    await server.start();
    const client = new pg.Client({ host: 'localhost', port, user: 'postgres', password: 'postgres', database: 'postgres' });
    // Shutting the server down raises on the client too; without this the teardown noise
    // crashes node and hides the migration error that actually caused it.
    client.on('error', () => {});
    await client.connect();
    await client.query(readFileSync(join(here, 'shim.sql'), 'utf8'));
    for (const file of readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort()) {
      try {
        await client.query(readFileSync(join(migrations, file), 'utf8'));
      } catch (err) {
        throw new Error(`Migration ${file} failed: ${err.message}${err.position ? ` (at character ${err.position})` : ''}`);
      }
    }
    return { client, stop: async () => { await client.end().catch(() => {}); await stop(); } };
  } catch (err) {
    await stop();
    throw err;
  }
}
