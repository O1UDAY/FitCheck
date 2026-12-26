import "server-only";
import { lookup } from "node:dns";
import { request as http, type RequestOptions } from "node:http";
import { request as https } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import { HttpError } from "./http";
/** Addresses inside this server or its network. A link that leads there is refused, so nobody can use the site to look around behind it. */
const inside = new BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) inside.addSubnet(a, n, "ipv4");
const outer = new BlockList(); outer.addSubnet("2000::", 3, "ipv6"); const oddities = new BlockList(); for (const [a, n] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) oddities.addSubnet(a, n, "ipv6");
export const isPublic = (ip: string) => { const v = isIP(ip); return v === 4 ? !inside.check(ip, "ipv4") : v === 6 ? outer.check(ip, "ipv6") && !oddities.check(ip, "ipv6") : false; };
const NO = "That link cannot be opened from here.";
/** The address is checked at the moment of connecting, so a name cannot point elsewhere after the check. */
const safeLookup: LookupFunction = (host, o, done) => lookup(host, { ...o, all: true }, (e, list) => { if (e) return done(e, "", 4); if (!list.length || !list.every(a => isPublic(a.address))) return done(Object.assign(new Error(NO), { code: "EPRIVATE" }), "", 4); if (o.all) (done as unknown as (e: null, l: typeof list) => void)(null, list); else done(null, list[0].address, list[0].family); });
/** Only the browser tests on this computer may fetch from it. */
const TEST = process.env.TEST_SHOP ?? "";
export async function fetchOut(link: string, max: number, accept: string, hops = 5): Promise<{ data: Buffer; type: string; url: string }> {
  let u: URL; try { u = new URL(link); } catch { throw new HttpError(400, "That is not a web address."); }
  const test = !!TEST && u.origin === TEST, bare = u.hostname.replace(/^\[|\]$/g, "");
  if (!test && (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password || (isIP(bare) && !isPublic(bare)))) throw new HttpError(400, NO);
  const got = await new Promise<{ status: number; to?: string; type: string; enc: string; data: Buffer }>((ok, no) => {
    const o: RequestOptions = { headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)", Accept: accept, "Accept-Language": "en", "Accept-Encoding": "gzip, br" }, signal: AbortSignal.timeout(12_000), ...(test ? {} : { lookup: safeLookup }) };
    const r = (u.protocol === "https:" ? https : http)(u, o, res => { const status = res.statusCode ?? 0, to = res.headers.location; if (status >= 300 && status < 400 && to) { res.destroy(); return ok({ status, to, type: "", enc: "", data: Buffer.alloc(0) }); } const parts: Buffer[] = []; let n = 0; res.on("data", (c: Buffer) => { n += c.length; if (n > max) { res.destroy(); no(new HttpError(413, "That page is too large to read.")); } else parts.push(c); }); res.on("end", () => ok({ status, type: String(res.headers["content-type"] ?? ""), enc: String(res.headers["content-encoding"] ?? ""), data: Buffer.concat(parts) })); res.on("error", no); });
    r.on("error", no); r.end();
  }).catch(e => { if (e instanceof HttpError) throw e; throw new HttpError(e?.code === "EPRIVATE" ? 400 : 502, e?.code === "EPRIVATE" ? NO : "The shop did not answer."); });
  if (got.to) { if (!hops) throw new HttpError(502, "That link goes round in circles."); return fetchOut(new URL(got.to, u).href, max, accept, hops - 1); }
  if (got.status !== 200) throw new HttpError(502, "The shop does not let other sites read this page.");
  const lim = { maxOutputLength: max * 4 }; try { const data = got.enc === "gzip" ? gunzipSync(got.data, lim) : got.enc === "br" ? brotliDecompressSync(got.data, lim) : got.enc === "deflate" ? inflateSync(got.data, lim) : got.data; return { data, type: got.type, url: u.href }; } catch { throw new HttpError(502, "The shop's page could not be read."); }
}
