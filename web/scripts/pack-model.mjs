// Makes the cutout model half as large to download. Each filter's numbers are stored in 8 bits with their own scale, and src/lib/vision/unpack.ts turns them back into the same model.
import fs from "node:fs";
export function pack(from, to) {
  const b = fs.readFileSync(from), parts = [], out = []; let done = 0;
  const varint = p => { let v = 0, s = 1; for (;;) { const c = b[p++]; v += (c & 127) * s; if (c < 128) return [v, p]; s *= 128; } };
  const fields = function* (p, end) { while (p < end) { let k; [k, p] = varint(p); const f = Math.floor(k / 8), w = k & 7; if (w === 0) { let v; [v, p] = varint(p); yield { f, v }; } else if (w === 2) { let n; [n, p] = varint(p); yield { f, at: p, end: p + n }; p += n; } else p += w === 1 ? 8 : 4; } };
  for (const m of fields(0, b.length)) if (m.f === 7) for (const g of fields(m.at, m.end)) if (g.f === 5) {
    const dims = []; let type = 0, raw = null; for (const t of fields(g.at, g.end)) { if (t.f === 1) { if (t.at != null) for (let p = t.at; p < t.end;) { let v; [v, p] = varint(p); dims.push(v); } else dims.push(t.v); } if (t.f === 2) type = t.v; if (t.f === 9) raw = t; }
    const n = raw ? (raw.end - raw.at) / 2 : 0; if (type !== 10 || n < 4096) continue;
    out.push(b.subarray(done, raw.at)); done = raw.end; const v = new Float16Array(b.buffer.slice(b.byteOffset + raw.at, b.byteOffset + raw.end)), rows = dims[0], w = n / rows, scale = new Float32Array(rows), q = new Int8Array(n);
    for (let r = 0; r < rows; r++) { let top = 0; for (let i = r * w; i < (r + 1) * w; i++) top = Math.max(top, Math.abs(v[i])); scale[r] = top / 127 || 1e-12; for (let i = r * w; i < (r + 1) * w; i++) q[i] = Math.round(v[i] / scale[r]); }
    parts.push([raw.at, n, rows]); out.push(Buffer.from(scale.buffer), Buffer.from(q.buffer));
  }
  out.push(b.subarray(done)); let h = JSON.stringify({ size: b.length, parts }); h += " ".repeat((4 - (h.length % 4)) % 4); const len = Buffer.alloc(4); len.writeUInt32LE(h.length); fs.writeFileSync(to, Buffer.concat([len, Buffer.from(h), ...out])); return { was: b.length, now: fs.statSync(to).size, tensors: parts.length };
}
