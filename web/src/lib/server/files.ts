import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { dataDir, one, q } from "./db";
import { HttpError } from "./http";

export type FileRow = { id: string; path: string; mime: string; width: number; height: number };
const MAX = 15 * 1024 * 1024, SMALL = ".512.webp";
/** For hosts whose disk is wiped at every restart: pictures are kept in the database instead. */
const inDb = () => process.env.FILES_IN_DB === "1";
const full = (p: string) => path.join(/* turbopackIgnore: true */ dataDir(), "files", p);

/** How much one account may store. Everyone shares the space of the database, so by default there is a limit only when pictures are kept in it. */
const room = () => Number(process.env.ACCOUNT_MB || (inDb() ? 120 : 0)) * 1024 * 1024;
async function put(userId: string, kind: string, ext: string, mime: string, data: Buffer, width?: number, height?: number) {
  const most = room(); if (most > 0 && Number((await one<{ n: string }>("select coalesce(sum(bytes),0) n from files where user_id=$1", [userId]))?.n) + data.length > most) throw new HttpError(413, `Your pictures fill the ${Math.round(most / 1048576)} MB this account may use. Delete some clothes or photos, then try again.`);
  const id = randomUUID(), rel = `${userId}/${id}.${ext}`;
  if (!inDb()) { await mkdir(full(userId), { recursive: true }); await writeFile(full(rel), data); }
  try { await q("insert into files(id,user_id,kind,path,mime,bytes,width,height) values ($1,$2,$3,$4,$5,$6,$7,$8)", [id, userId, kind, rel, mime, data.length, width ?? null, height ?? null]); if (inDb()) await q("insert into file_data(file_id,data) values ($1,$2)", [id, data]); }
  catch (e) { if (inDb()) await q("delete from files where id=$1", [id]).catch(() => {}); else await rm(full(rel), { force: true }); throw e; }
  return { id, width: width ?? 0, height: height ?? 0, data };
}
/** Every picture is decoded and written again, which drops location data and anything that is not an image. */
export async function saveImage(userId: string, kind: string, file: Blob, { alpha = false, max = 2000 } = {}) {
  if (file.size > MAX) throw new HttpError(413, "That picture is over 15 MB. Choose a smaller one.");
  if (!file.size) throw new HttpError(400, "That file is empty.");
  let img;
  try {
    img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize(max, max, { fit: "inside", withoutEnlargement: true });
    const { data, info } = await (alpha ? img.webp({ quality: 88, alphaQuality: 95 }) : img.flatten({ background: "#ffffff" }).jpeg({ quality: 88 })).toBuffer({ resolveWithObject: true });
    if (info.width < 32 || info.height < 32) throw new HttpError(400, "That picture is too small to use. It needs at least 32 pixels on each side.");
    return await put(userId, kind, alpha ? "webp" : "jpg", alpha ? "image/webp" : "image/jpeg", data, info.width, info.height);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(415, "That file could not be read as a picture. Use JPG, PNG, WebP or AVIF.");
  }
}
/** For pictures that ship with this project. They are already clean, so they are stored as they are. */
export async function saveOwnAsset(userId: string, kind: string, data: Buffer) { const m = await sharp(data).metadata(); return put(userId, kind, "webp", "image/webp", data, m.width, m.height); }
export async function readOwned(userId: string, id: string) {
  const f = await one<FileRow>("select id,path,mime,width,height from files where user_id=$1 and id=$2", [userId, id]);
  if (!f) return f;
  if (!inDb()) return { ...f, data: await readFile(full(f.path)) };
  const d = await one<{ data: Uint8Array }>("select data from file_data where file_id=$1", [id]);
  return d && { ...f, data: Buffer.from(d.data) };
}
/** The small copy of a picture. It is made on first use and kept, because making it is slow on a small server. */
export async function readSmall(userId: string, id: string) {
  const f = await one<FileRow>("select id,path,mime,width,height from files where user_id=$1 and id=$2", [userId, id]); if (!f || !f.mime.startsWith("image/")) return null; const at = full(f.path) + SMALL;
  const kept = inDb() ? (await one<{ small: Uint8Array | null }>("select small from file_data where file_id=$1", [id]))?.small : await readFile(at).catch(() => null); if (kept) return Buffer.from(kept);
  const big = await readOwned(userId, id); if (!big) return null; const small = await sharp(big.data).resize(512, 512, { fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
  // Losing the copy costs time only, so a failed save is not a failed picture.
  await (inDb() ? q("update file_data set small=$2 where file_id=$1", [id, small]) : writeFile(at, small)).catch(() => {}); return small;
}
export async function dropFiles(userId: string, ids: (string | null | undefined)[]) {
  const list = ids.filter(Boolean);
  if (!list.length) return;
  const rows = await q<{ path: string }>("delete from files where user_id=$1 and id=any($2::uuid[]) returning path", [userId, list]);
  await Promise.all(rows.flatMap(r => [rm(full(r.path), { force: true }), rm(full(r.path) + SMALL, { force: true })]));
}
/** For saves with several steps. If a later step fails, every picture passed through keep() is removed again. */
export async function allOrNothing<T>(userId: string, fn: (keep: <F extends { id: string }>(f: Promise<F>) => Promise<F>) => Promise<T>): Promise<T> {
  const ids: string[] = [];
  try { return await fn(async f => { const s = await f; ids.push(s.id); return s; }); } catch (e) { await dropFiles(userId, ids); throw e; }
}
export const dropUserFolder = (userId: string) => rm(full(userId), { recursive: true, force: true });

/** Difference hash on the cutout. Near-identical pictures give nearly the same 64 bits. */
export async function dhash(data: Buffer) {
  const px = await sharp(data).flatten({ background: "#ffffff" }).trim().resize(9, 8, { fit: "fill" }).greyscale().raw().toBuffer().catch(() => null);
  if (!px) return null;
  let h = "";
  for (let y = 0; y < 8; y++) { let b = 0; for (let x = 0; x < 8; x++) b = (b << 1) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1 : 0); h += b.toString(16).padStart(2, "0"); }
  return h;
}
export const hashDistance = (a: string, b: string) => { let d = 0; for (let i = 0; i < 16; i += 2) { let x = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16); while (x) { d += x & 1; x >>= 1; } } return d; };
