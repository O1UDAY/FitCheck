import "server-only";
import sharp from "sharp";
import type { Item } from "../items";
import { slotOf } from "../items";
import { one, q } from "./db";
import { dropFiles, readOwned, saveImage } from "./files";

// Request and answer shapes follow https://docs.fashn.ai/api-reference/tryon-max
const API = () => process.env.FASHN_API_URL || "https://api.fashn.ai/v1";
export const tryonConfigured = () => !!process.env.FASHN_API_KEY;
const TIMEOUT = Number(process.env.TRYON_TIMEOUT_MS || 180_000);
const call = async (path: string, init?: RequestInit) => {
  const r = await fetch(API() + path, { ...init, headers: { Authorization: `Bearer ${process.env.FASHN_API_KEY}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(30_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? "The try-on service rejected the key." : r.status === 429 ? "The try-on service is busy or out of credits." : j?.message || `The try-on service answered with error ${r.status}.`);
  return j;
};
/** The service asks for one picture of the whole outfit, so the pieces are laid out together on white. */
export async function flatLay(userId: string, items: Item[]) {
  const W = 1200, H = 1500, order = ["outer", "mid", "shirt", "base", "bottom", "shoes"], list = items.filter(i => i.cutout_file || i.original_file).sort((a, b) => (order.indexOf(slotOf(a)) + 99) % 99 - (order.indexOf(slotOf(b)) + 99) % 99);
  if (!list.length) throw new Error("None of these pieces has a picture.");
  const cols = list.length > 4 ? 3 : list.length > 1 ? 2 : 1, rows = Math.ceil(list.length / cols), cw = Math.floor(W / cols), ch = Math.floor(H / rows);
  const parts = await Promise.all(list.map(async (it, n) => {
    const f = await readOwned(userId, (it.cutout_file || it.original_file)!);
    if (!f) throw new Error(`The picture of ${it.name} is missing.`);
    const { data, info } = await sharp(f.data).trim().resize(cw - 40, ch - 40, { fit: "inside" }).png().toBuffer({ resolveWithObject: true });
    return { input: data, left: (n % cols) * cw + Math.round((cw - info.width) / 2), top: Math.floor(n / cols) * ch + Math.round((ch - info.height) / 2) };
  }));
  return sharp({ create: { width: W, height: H, channels: 3, background: "#fff" } }).composite(parts).jpeg({ quality: 92 }).toBuffer();
}
const uri = (b: Buffer) => `data:image/jpeg;base64,${b.toString("base64")}`;
export async function runJob(jobId: string, userId: string, photoFile: string, items: Item[]) {
  const set = (status: string, error: string | null = null, result: string | null = null) => q("update jobs set status=$2,error=$3,result_file=coalesce($4,result_file),updated_at=now() where id=$1 returning id", [jobId, status, error, result]);
  try {
    await set("running");
    const person = await readOwned(userId, photoFile);
    if (!person) throw new Error("The photo is no longer there.");
    const start = await call("/run", { method: "POST", body: JSON.stringify({ model_name: "tryon-max", inputs: { model_image: uri(person.data), product_image: uri(await flatLay(userId, items)), resolution: "1k", generation_mode: "balanced", output_format: "jpeg", return_base64: true, prompt: `Dress the person in the complete outfit: ${items.map(i => i.name).join(", ")}` } }) });
    if (!start.id) throw new Error("The try-on service did not accept the pictures.");
    await q("update jobs set provider_id=$2 where id=$1", [jobId, start.id]);
    const end = Date.now() + TIMEOUT;
    while (Date.now() < end) {
      await new Promise(r => setTimeout(r, Math.min(2500, TIMEOUT / 4)));
      const s = await call(`/status/${start.id}`);
      if (s.status === "failed") throw new Error(s.error?.message || "The try-on service could not make this picture.");
      if (s.status !== "completed") continue;
      const out: string = s.output[0];
      const data = out.startsWith("data:") ? Buffer.from(out.slice(out.indexOf(",") + 1), "base64") : Buffer.from(await (await fetch(out)).arrayBuffer());
      if (!(await one("select 1 from jobs where id=$1", [jobId]))) return;
      const pic = await saveImage(userId, "tryon", new Blob([new Uint8Array(data)]));
      // The photo may have been deleted while the picture was being stored. Then the picture goes too.
      if (!(await set("done", null, pic.id)).length) await dropFiles(userId, [pic.id]);
      return;
    }
    throw new Error("The try-on service took too long. Your photo and outfit are unchanged, so you can try again.");
  } catch (e) { await set("failed", e instanceof Error ? e.message.slice(0, 300) : "Unknown error"); }
}
