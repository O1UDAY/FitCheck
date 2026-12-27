import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, it } from "vitest";
it("one account cannot take the space of the others", async () => {
  Object.assign(process.env, { DATA_DIR: mkdtempSync(path.join(tmpdir(), "room-")), FILES_IN_DB: "1", ACCOUNT_MB: "0.02" });
  const { q } = await import("@/lib/server/db"), { saveImage } = await import("@/lib/server/files");
  const [a, b] = await q<{ id: string }>("insert into users(email,password_hash) values ('a@example.com','x'),('b@example.com','x') returning id");
  const noise = await sharp(Buffer.from(Array.from({ length: 120 * 120 * 3 }, (_, i) => (i * 7919) % 251)), { raw: { width: 120, height: 120, channels: 3 } }).png().toBuffer(), save = (id: string) => saveImage(id, "photo", new Blob([new Uint8Array(noise)]));
  let saved = 0; await expect((async () => { for (; saved < 60; saved++) await save(a.id); })()).rejects.toThrow("may use"); expect(saved).toBeGreaterThan(0);
  expect((await save(b.id)).id).toBeTruthy(); expect(await q("select 1 from files where user_id=$1", [a.id])).toHaveLength(saved);
}, 40000);
