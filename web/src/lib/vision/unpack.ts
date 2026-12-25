/** The nearest number that fits in 16 bits, as its bit pattern. */
const wide = new Float32Array(1), bits = new Uint32Array(wide.buffer);
export function half(v: number) { wide[0] = v; const x = bits[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112, m = x & 0x7fffff; if (e >= 31) return sign | 0x7bff; if (e <= 0) { if (e < -10) return sign; const f = m | 0x800000, s = 14 - e; return sign | ((f + (1 << (s - 1))) >>> s); } return sign + ((((e << 10) | (m >>> 13)) + ((m >>> 12) & 1)) & 0x7fff); }
/** Turns the small download made by scripts/pack-model.mjs back into the full model, with pauses so the page stays responsive. */
export async function unpack(b: Uint8Array): Promise<Uint8Array> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(0, true), { size, parts } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as { size: number; parts: [number, number, number][] }, out = new Uint8Array(size); let from = 4 + n, to = 0, since = 0;
  for (const [at, count, rows] of parts) {
    out.set(b.subarray(from, from + at - to), to); from += at - to; const w = count / rows, q = new Int8Array(b.buffer, b.byteOffset + from + rows * 4, count), f = new Uint16Array(count), table = new Uint16Array(256);
    // Every number in a filter is one of 255 values, so each is worked out once.
    for (let r = 0; r < rows; r++) { const s = v.getFloat32(from + r * 4, true), o = r * w; if (w > 64) { for (let i = 0; i < 256; i++) table[i] = half((i - 128) * s); for (let i = o; i < o + w; i++) f[i] = table[q[i] + 128]; } else for (let i = o; i < o + w; i++) f[i] = half(q[i] * s); }
    out.set(new Uint8Array(f.buffer), at); from += rows * 4 + count; to = at + count * 2; since += count; if (since > 3e6) { since = 0; await new Promise(r => setTimeout(r)); }
  }
  out.set(b.subarray(from), to); return out;
}
