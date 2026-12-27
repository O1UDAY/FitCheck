import { expect, test } from "vitest";
import { openBackup } from "@/lib/restore";
/** A ZIP with one stored file, as the backup page writes it. The checksum is not read, so it stays zero. */
const zip = (name: string, text: string) => {
  const n = Buffer.from(name), d = Buffer.from(text), local = Buffer.alloc(30), dir = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt32LE(d.length, 18); local.writeUInt32LE(d.length, 22); local.writeUInt16LE(n.length, 26);
  dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt32LE(d.length, 20); dir.writeUInt32LE(d.length, 24); dir.writeUInt16LE(n.length, 28);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(30 + n.length + d.length, 16);
  return new File([Buffer.concat([local, n, d, dir, n, end])], "backup.zip");
};
test("backups made before and after the change of name both open", async () => { for (const name of ["fitcheck.json", "toile.json"]) expect((await openBackup(zip(name, '{"items":[{"id":"a"}]}'))).items).toEqual([{ id: "a" }]); });
test("another ZIP file is refused", async () => { await expect(openBackup(zip("other.json", "{}"))).rejects.toThrow("not a wardrobe backup"); });
