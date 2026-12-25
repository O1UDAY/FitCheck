import "server-only";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { moveFrom } from "./move";

export interface Queryable { q<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> }
interface Driver extends Queryable { exec(sql: string): Promise<unknown>; tx<R>(fn: (t: Queryable) => Promise<R>): Promise<R> }

export const dataDir = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.DATA_DIR || ".data");

/** NEON_DATABASE_URL wins. A DATABASE_URL beside it is the old place, which is copied from once. */
const url = () => process.env.NEON_DATABASE_URL?.trim() || process.env.DATABASE_URL;
async function connect(): Promise<Driver> {
  if (url()) {
    const pg = await import("pg");
    pg.default.types.setTypeParser(1082, v => v);
    pg.default.types.setTypeParser(1700, v => Number(v));
    const pool = new pg.default.Pool({ connectionString: url(), max: 10, connectionTimeoutMillis: 20000 });
    // A database that goes to sleep closes its idle connections. Without this line that would stop the whole site.
    pool.on("error", e => console.error("A database connection was closed:", e.message));
    return {
      q: async <T,>(sql: string, p: unknown[] = []) => (await pool.query(sql, p)).rows as T[],
      exec: sql => pool.query(sql),
      tx: async fn => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const r = await fn({ q: async <T,>(sql: string, p: unknown[] = []) => (await c.query(sql, p)).rows as T[] });
          await c.query("commit");
          return r;
        } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  await mkdir(dataDir(), { recursive: true });
  const db = await PGlite.create({ dataDir: path.join(dataDir(), "db"), parsers: { 1082: v => v, 1700: v => Number(v) } });
  return {
    q: async <T,>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows,
    exec: sql => db.exec(sql),
    tx: fn => db.transaction(t => fn({ q: async <T,>(sql: string, p: unknown[] = []) => (await t.query<T>(sql, p)).rows })),
  };
}

async function open() {
  const d = await connect();
  await d.exec("create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())");
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), "migrations");
  const done = new Set((await d.q<{ name: string }>("select name from migrations")).map(r => r.name));
  for (const f of (await readdir(dir)).filter(f => f.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    await d.exec(`begin; ${await readFile(path.join(dir, f), "utf8")}; insert into migrations(name) values ('${f}'); commit;`);
  }
  const old = process.env.DATABASE_URL; if (process.env.NEON_DATABASE_URL && old && old !== url()) await moveFrom(old, d.tx);
  return d;
}

// One connection per process, opened on first use. The embedded database allows a single process.
const g = globalThis as unknown as { __db?: Promise<Driver> };
const db = () => (g.__db ??= open().catch(e => { g.__db = undefined; throw e; }));
export const q = async <T = Record<string, unknown>>(sql: string, params?: unknown[]) => (await db()).q<T>(sql, params);
export const one = async <T = Record<string, unknown>>(sql: string, params?: unknown[]) => (await q<T>(sql, params))[0] as T | undefined;
export const tx = async <R>(fn: (t: Queryable) => Promise<R>) => (await db()).tx(fn);
