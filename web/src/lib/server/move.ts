import "server-only";
import type { Queryable } from "./db";
/** Things that only matter to the old place: logins, counters and cached weather. */
const LEAVE = new Set(["migrations", "sessions", "email_tokens", "rate_limits", "outbox", "weather_cache", "faults"]), MARK = "moved-from-old-database";
type Col = { t: string; n: string; ty: string };
const COLS = "select c.relname t, a.attname n, format_type(a.atttypid,a.atttypmod) ty from pg_attribute a join pg_class c on c.oid=a.attrelid where c.relnamespace='public'::regnamespace and c.relkind='r' and a.attnum>0 and not a.attisdropped and a.attgenerated='' order by a.attnum";
/** Copies everything from the old database into a new one, once. All of it arrives or none of it, and the old one is only read. If it fails the site stays closed, so nobody starts over in an empty wardrobe by mistake. */
export async function moveFrom(url: string, tx: <R>(fn: (t: Queryable) => Promise<R>) => Promise<R>) {
  await tx(async to => {
    await to.q("lock table migrations in share row exclusive mode"); if ((await to.q("select 1 from migrations where name=$1", [MARK])).length) return;
    if (!(await to.q("select 1 from users limit 1")).length) {
      const pg = await import("pg"), old = new pg.default.Client({ connectionString: url, connectionTimeoutMillis: 20000 }); old.on("error", () => {}); await old.connect();
      try {
        await old.query("begin isolation level repeatable read read only");
        const a = (await old.query<Col>(COLS)).rows, b = await to.q<Col>(COLS), refs = await to.q<{ t: string; r: string }>("select a.relname t, b.relname r from pg_constraint k join pg_class a on a.oid=k.conrelid join pg_class b on b.oid=k.confrelid where k.contype='f' and a.relnamespace='public'::regnamespace");
        const left = new Set(b.map(c => c.t).filter(t => !LEAVE.has(t) && a.some(c => c.t === t))); let rows = 0;
        while (left.size) {
          const t = [...left].find(x => !refs.some(r => r.t === x && r.r !== x && left.has(r.r))); if (!t) throw new Error("The tables refer to each other in a circle."); left.delete(t);
          const cols = b.filter(c => c.t === t && a.some(o => o.t === t && o.n === c.n)), names = cols.map(c => `"${c.n}"`).join(), at = (await old.query<{ c: string }>(`select ctid::text c from "${t}"`)).rows.map(r => r.c), size = t === "file_data" ? 1 : 50; // One picture at a time, so a small server never holds many.
          for (let i = 0; i < at.length; i += size) {
            const got = (await old.query<(string | null)[]>({ text: `select ${cols.map((c, k) => `"${c.n}"::text c${k}`).join()} from "${t}" where ctid = any($1::tid[])`, values: [at.slice(i, i + size)], rowMode: "array" })).rows;
            await to.q(`insert into "${t}"(${names}) values ${got.map((_, r) => `(${cols.map((c, k) => `$${r * cols.length + k + 1}::${c.ty}`).join()})`).join()}`, got.flat());
          }
          const [{ n }] = await to.q<{ n: number }>(`select count(*)::int n from "${t}"`); if (n !== at.length) throw new Error(`${t}: ${n} of ${at.length} rows arrived.`); rows += n;
        }
        console.log(`Moved ${rows} rows from the old database.`);
      } finally { await old.end().catch(() => {}); }
    }
    await to.q("insert into migrations(name) values ($1)", [MARK]);
  });
}
