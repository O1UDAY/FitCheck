import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, it } from "vitest";
it("a picture kept in memory stays private and is gone once deleted", async () => {
  Object.assign(process.env, { DATA_DIR: mkdtempSync(path.join(tmpdir(), "hot-")), FILES_IN_DB: "1" });
  const { q } = await import("@/lib/server/db"), { dropFiles, dropUserFolder, readSmall, saveImage } = await import("@/lib/server/files");
  const [a, b] = await q<{ id: string }>("insert into users(email,password_hash) values ('a@example.com','x'),('b@example.com','x') returning id"), pic = new Blob([new Uint8Array(await sharp({ create: { width: 900, height: 900, channels: 3, background: "#884422" } }).png().toBuffer())]);
  const one = await saveImage(a.id, "photo", pic), two = await saveImage(a.id, "photo", pic), first = await readSmall(a.id, one.id);
  expect((await sharp(first!).metadata()).width).toBe(512); expect(await readSmall(a.id, one.id)).toBe(first); await readSmall(a.id, two.id);
  expect(await readSmall(b.id, one.id)).toBeNull();
  await dropFiles(a.id, [one.id]); expect(await readSmall(a.id, one.id)).toBeNull();
  await q("delete from users where id=$1", [a.id]); await dropUserFolder(a.id); expect(await readSmall(a.id, two.id)).toBeNull();
}, 40000);
