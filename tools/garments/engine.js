// Cloth renderer: turns flat pattern outlines into lit, textured garment images.
// Everything is authored in one body-space frame (1000 x 2000) so that every
// piece lines up with the studio form without per-item offsets.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0), ((s ^ s >>> 14) >>> 0) / 4294967296); }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; }
export const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let k = 0; k < o; k++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
function cell(x, y) { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const dx = i + u + hash(i + u, j + v) - x, dy = j + v + hash(j + v + 91, i + u + 37) - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.sqrt(b) - Math.sqrt(a); }
export const hex = c => [1, 3, 5].map(i => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2));

function boxBlur(src, w, h, r) {
  r = Math.round(r); if (r < 1) return src; let a = src, b = new Float32Array(w * h); const k = 1 / (2 * r + 1);
  for (let p = 0; p < 3; p++) {
    for (let y = 0; y < h; y++) { const o = y * w; let s = a[o] * (r + 1); for (let i = 0; i < r; i++) s += a[o + Math.min(i, w - 1)]; for (let x = 0; x < w; x++) { s += a[o + Math.min(x + r, w - 1)] - (x ? a[o + Math.max(x - r - 1, 0)] : a[o]); b[o + x] = s * k; } }
    const c = p ? a : new Float32Array(w * h);
    for (let x = 0; x < w; x++) { let s = b[x] * (r + 1); for (let i = 0; i < r; i++) s += b[x + Math.min(i, h - 1) * w]; for (let y = 0; y < h; y++) { s += b[x + Math.min(y + r, h - 1) * w] - (y ? b[x + Math.max(y - r - 1, 0) * w] : b[x]); c[y * w + x] = s * k; } }
    a = c;
  } return a;
}
function edt(mask, w, h) { // exact distance to the outside of the mask
  const INF = 1e12, f = new Float64Array(w * h); for (let i = 0; i < f.length; i++) f[i] = mask[i] > .5 ? INF : 0;
  const n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n), g = new Float64Array(n);
  const pass = (len) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; pass(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
  const o = new Float32Array(w * h); for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; pass(w); for (let x = 0; x < w; x++) o[y * w + x] = Math.sqrt(Math.min(d[x], 1e8)); } return o;
}

// Fabrics: [height detail, albedo multiplier] at body-space point.
export const fabrics = {
  jersey: (x, y) => [noise(x * 1.1, y * 1.1) * .10, 1 + noise(x * .9, y * .9) * .015],
  poplin: (x, y) => [Math.sin(x * 3.1) * Math.sin(y * 3.1) * .05, 1],
  oxford: (x, y) => { const t = Math.sin(x * 2.4) * Math.sin(y * 2.4); return [t * .10, 1 + t * .05 + noise(x * .7, y * .7) * .02]; },
  wool: (x, y) => [fbm(x * .55, y * .55, 3) * .7, 1 + fbm(x * .5, y * .9, 3) * .16],
  suiting: (x, y) => { const t = Math.sin((x + y) * 2.2); return [t * .06 + noise(x * .8, y * .8) * .08, 1 + t * .03 + noise(x * .6, y * 1.4) * .07]; },
  denim: (x, y) => { const t = Math.sin((x * .8 + y) * 1.9 + noise(x * .4, y * .4)); return [t * .16 + noise(x, y) * .12, 1 + t * .10 + noise(x * 1.6, y * .16) * .13]; },
  leather: (x, y) => { const c = cell(x * .24, y * .24), d = cell(x * .55, y * .55); return [Math.min(c, .3) * .55 + Math.min(d, .3) * .4, 1 + (c - .3) * .08]; },
  fleece: (x, y) => [fbm(x * .5, y * .5, 3) * .35, 1 + noise(x * 1.5, y * .5) * .17 + noise(x * .5, y * 1.4) * .08],
  knit: (x, y) => { const u = x / 7.2, i = Math.floor(u), f = u - i - .5, v = y / 5.4 + Math.abs(f) * 1.5; const s = Math.pow(Math.abs(Math.sin(v * Math.PI)), .7) * Math.sqrt(1 - Math.min(1, Math.abs(Math.abs(f) - .25) * 3.4) ** 2); return [s * 1.7, .80 + s * .28]; },
  rib: (x, y) => { const s = Math.pow(Math.abs(Math.sin(x * Math.PI / 9)), .8); return [s * 2.2 + Math.sin(y * 1.6) * .12, .78 + s * .26]; },
  twill: (x, y) => { const t = Math.sin((x - y) * 1.7); return [t * .11 + noise(x, y) * .08, 1 + t * .04 + noise(x * .8, y * .8) * .05]; },
  canvas: (x, y) => [Math.sin(x * 2) * Math.sin(y * 2) * .18, 1 + noise(x, y) * .05],
  smooth: () => [0, 1], rubber: (x, y) => [noise(x * .7, y * .7) * .04, 1],
  form: (x, y) => [noise(x * .5, y * .5) * .05, 1 + fbm(x * .02, y * .02, 3) * .03],
};

export class Cloth {
  constructor([x, y, w, h], scale = 1.5) {
    this.ox = x; this.oy = y; this.S = scale; this.w = Math.round(w * scale); this.h = Math.round(h * scale); const n = this.w * this.h;
    this.rgb = new Float32Array(n * 3); this.a = new Float32Array(n); this.H = new Float32Array(n); this.alb = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3);
    this.cv = new OffscreenCanvas(this.w, this.h); this.cx = this.cv.getContext('2d', { willReadFrequently: true });
  }
  raster(draw, mirror) {
    const c = this.cx, S = this.S; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.w, this.h);
    mirror ? c.setTransform(-S, 0, 0, S, (1000 - this.ox) * S, -this.oy * S) : c.setTransform(S, 0, 0, S, -this.ox * S, -this.oy * S);
    c.fillStyle = c.strokeStyle = '#000'; c.lineJoin = c.lineCap = 'round'; draw(c);
    const d = c.getImageData(0, 0, this.w, this.h).data, m = new Float32Array(this.w * this.h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255; return m;
  }
  /* o: path, color, fabric, R (roundness radius), depth, folds[], seams[], stitch[], wrinkle, spec, gloss, sheen, mirror, lift (shadow), clip, fade(x,y) */
  part(o) {
    const S = this.S, FW = this.w, FH = this.h, mir = o.mirror, P = (Array.isArray(o.path) ? o.path : [o.path]).map(p => new Path2D(p));
    const full = this.raster(c => { if (o.clip) c.clip(new Path2D(o.clip)); o.stroke ? (c.lineWidth = o.stroke, P.forEach(p => c.stroke(p))) : P.forEach(p => c.fill(p)); if (o.cut) { c.globalCompositeOperation = 'destination-out'; c.fill(new Path2D(o.cut)); c.globalCompositeOperation = 'source-over'; } }, mir);
    let x0 = FW, x1 = 0, y0 = FH, y1 = 0; for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (full[y * FW + x] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return this;
    // work only inside the part's own bounds, padded for its shadow
    const pad = Math.ceil(((o.lift ?? 7) * 3 + 8) * S), X0 = Math.max(0, x0 - pad), Y0 = Math.max(0, y0 - pad), w = Math.min(FW, x1 + pad + 1) - X0, h = Math.min(FH, y1 + pad + 1) - Y0, n = w * h, ox = this.ox + X0 / S, oy = this.oy + Y0 / S;
    const crop = a => { const b = new Float32Array(n); for (let y = 0; y < h; y++) b.set(a.subarray((y + Y0) * FW + X0, (y + Y0) * FW + X0 + w), y * w); return b; }, m = crop(full); x0 -= X0; x1 -= X0; y0 -= Y0; y1 -= Y0;
    const R = (o.R ?? 40) * S, dist = edt(m, w, h); let H = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = Math.min(dist[i], R); H[i] = Math.sqrt(R * R - (R - t) * (R - t)) * (o.depth ?? .8); }
    H = boxBlur(H, w, h, Math.max(1, R * .10));
    const edge = (o.edge ?? 3) * S; for (let i = 0; i < n; i++) if (m[i] > 0) { const t = clamp(dist[i] / edge); H[i] += Math.sqrt(1 - (1 - t) ** 2) * edge * .55; }
    // folds and drape are smooth: evaluate on a half-resolution grid, then interpolate
    const gw = (w >> 1) + 2, gh = (h >> 1) + 2, Q = new Float32Array(gw * gh);
    for (const f of o.folds || []) {
      let [ax, ay, bx, by, cx, cy, wd, am, sk = .5] = f; if (mir) { ax = 1000 - ax; bx = 1000 - bx; cx = 1000 - cx; sk = -sk; }
      const N = 14, px = [], py = []; for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; px.push((u * u * ax + 2 * u * t * bx + t * t * cx - ox) * S); py.push((u * u * ay + 2 * u * t * by + t * t * cy - oy) * S); }
      const W = wd * S, pad = W * 3.2, fx0 = Math.max(x0, Math.floor(Math.min(...px) - pad)), fx1 = Math.min(x1, Math.ceil(Math.max(...px) + pad)), fy0 = Math.max(y0, Math.floor(Math.min(...py) - pad)), fy1 = Math.min(y1, Math.ceil(Math.max(...py) + pad));
      for (let gy = fy0 >> 1; gy <= (fy1 >> 1) + 1; gy++) for (let gx = fx0 >> 1; gx <= (fx1 >> 1) + 1; gx++) {
        const x = gx * 2, y = gy * 2, i = gy * gw + gx; let best = 1e9, bt = 0, sg = 0;
        for (let k = 0; k < N; k++) { const dx = px[k + 1] - px[k], dy = py[k + 1] - py[k], q = clamp(((x - px[k]) * dx + (y - py[k]) * dy) / (dx * dx + dy * dy + 1e-6)), ex = x - px[k] - q * dx, ey = y - py[k] - q * dy, d = ex * ex + ey * ey; if (d < best) { best = d; bt = (k + q) / N; sg = dx * ey - dy * ex; } }
        const tp = Math.pow(Math.sin(Math.PI * clamp(bt)), .9), ww = W * (.45 + .55 * tp), d = Math.sqrt(best) / ww * (sg < 0 ? -1 : 1); if (Math.abs(d) > 3.2) continue;
        const e = d > 0 ? d * (1 + sk) : d * (1 - sk * .6); Q[i] += am * S * tp * (Math.exp(-e * e) - .55 * Math.exp(-((d - 1.5) ** 2) * 1.4) - .3 * Math.exp(-((d + 1.7) ** 2)));
      }
    }
    // broad drape and small wrinkles
    const wr = o.wrinkle ?? .5, sd = o.seed ?? 3, fab = fabrics[o.fabric || 'jersey'], alb = new Float32Array(n), det = new Float32Array(n);
    if (wr || o.crumple) for (let gy = y0 >> 1; gy <= (y1 >> 1) + 1; gy++) for (let gx = x0 >> 1; gx <= (x1 >> 1) + 1; gx++) {
      const bx = gx * 2 / S + ox, by = gy * 2 / S + oy, i = gy * gw + gx, q = fbm(bx * .008 + sd, by * .006, 2) * 1.2;
      if (wr) { const r1 = 1 - Math.abs(noise(bx * .014 + q + sd, by * .007 + q)); Q[i] += wr * S * (r1 * r1 * 7 + fbm(bx * .035 + sd * 3 + q, by * .022, 3) * 4.2); }
      if (o.crumple) { const c = 1 - Math.abs(noise(bx * .045 + q * 2 + sd, by * .05 - q)), d = 1 - Math.abs(noise(bx * .09 - q + sd, by * .08 + q * 2)); Q[i] += o.crumple * S * (c * c * 3.4 + d * d * 1.2); }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x; if (!m[i]) continue; let bx = x / S + ox, by = y / S + oy; const [a, b] = fab(bx, by); det[i] = a * S * (o.grain ?? 1); alb[i] = b;
      const g = (y >> 1) * gw + (x >> 1), u = (x & 1) / 2, v = (y & 1) / 2; H[i] += (Q[g] * (1 - u) + Q[g + 1] * u) * (1 - v) + (Q[g + gw] * (1 - u) + Q[g + gw + 1] * u) * v;
    }
    const line = (paths, width) => crop(this.raster(c => { c.lineWidth = width; for (const s of paths) c.stroke(new Path2D(s)); }, mir));
    if (o.seams) { const s = boxBlur(line(o.seams, 2.4), w, h, S * .9); for (let i = 0; i < n; i++) { H[i] -= s[i] * 4.2 * S; if (s[i]) alb[i] *= 1 - s[i] * .28; } const p = boxBlur(line(o.seams, 13), w, h, S * 2.6); for (let i = 0; i < n; i++) if (p[i]) H[i] += p[i] * (o.pucker ?? .9) * S * (1 + .45 * noise((i % w) / S * .16, (i / w | 0) / S * .16)); }
    if (o.zip) { const z = line(o.zip, 9); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (z[i] > .3) { const t = Math.sin(y / S * 1.5) > 0; det[i] = t ? 1.6 * S : 0; H[i] += 1.5 * S; alb[i] = -1 - (t ? .62 : .1); } } }
    let st; if (o.stitch) { st = crop(this.raster(c => { c.lineWidth = o.stitchW || 1.7; c.setLineDash([5, 3.2]); for (const s of o.stitch) c.stroke(new Path2D(s)); }, mir)); for (let i = 0; i < n; i++) if (st[i]) H[i] += st[i] * 1.1 * S; }
    // contact shadow onto what is already there
    if (o.lift !== 0) { const sh = boxBlur(m, w, h, (o.lift ?? 7) * S), dx = Math.round(3 * S), dy = Math.round(6 * S); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + Y0) * FW + x + X0; if (!this.a[i]) continue; const xx = clamp(x - dx, 0, w - 1), yy = clamp(y - dy, 0, h - 1), k = 1 - .62 * sh[yy * w + xx] * (o.shade ?? 1); this.rgb[i * 3] *= k; this.rgb[i * 3 + 1] *= k; this.rgb[i * 3 + 2] *= k; this.alb[i * 3] *= k; this.alb[i * 3 + 1] *= k; this.alb[i * 3 + 2] *= k; } }
    const soft = boxBlur(H.slice(), w, h, 9 * S), wide = boxBlur(H.slice(), w, h, 26 * S), T = new Float32Array(n); for (let i = 0; i < n; i++) T[i] = H[i] + det[i];
    const fc = o.fadeColor ? hex(o.fadeColor) : [1, 1, 1], col = hex(o.color), stc = o.stitchColor ? hex(o.stitchColor) : col.map(c => c * 1.5), spec = o.spec ?? .05, gl = o.gloss ?? 12, sheen = o.sheen ?? 0;
    const norm = (a, b, c) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; }, K = norm(-.52, -.62, .62), F = norm(.85, -.05, .5), HV = norm(-.52, -.62, 1.62), RV = norm(.8, -.35, 1.1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x, A = m[i]; if (!A) continue; const L = x && m[i - 1] > .5 ? i - 1 : i, Rr = x < w - 1 && m[i + 1] > .5 ? i + 1 : i, U = y && m[i - w] > .5 ? i - w : i, D = y < h - 1 && m[i + w] > .5 ? i + w : i;
      let nx = -(T[Rr] - T[L]) / Math.max(1, Rr - L), ny = -(T[D] - T[U]) / Math.max(1, (D - U) / w); const l = 1 / Math.sqrt(nx * nx + ny * ny + 1); nx *= l; ny *= l; const nz = l;
      const kd = nx * K[0] + ny * K[1] + nz * K[2], key = Math.pow(clamp((kd + .28) / 1.28), 1.25), fill = clamp((nx * F[0] + ny * F[1] + nz * F[2] + .2) / 1.2);
      const ao = clamp(1 + (H[i] - soft[i]) / S * .058, .42, 1.12) * clamp(1 + (H[i] - wide[i]) / S * .012, .6, 1.05), sp = Math.pow(clamp(nx * HV[0] + ny * HV[1] + nz * HV[2]), gl) * spec + Math.pow(clamp(nx * RV[0] + ny * RV[1] + nz * RV[2]), gl * 1.6) * spec * .45, sn = Math.pow(1 - nz, 2.2) * sheen;
      const lit = (.20 + key * .92 + fill * .20) * ao; let c = col, v = alb[i], metal = 0; if (v < -.5) { metal = -v - 1; c = [metal, metal, metal * .97]; v = 1; }
      const G = (y + Y0) * FW + x + X0, f = o.fade ? o.fade(mir ? 1000 - (x / S + ox) : x / S + ox, y / S + oy, H[i] - soft[i]) : 0, sk = st ? st[i] * .85 : 0;
      for (let k = 0; k < 3; k++) { let b = c[k] * v; b = mix(b, fc[k] * v, f); b = mix(b, stc[k], sk); const out = b * lit + (sp * ao) + sn * (b * .7 + .06), j = G * 3 + k; this.rgb[j] = mix(this.rgb[j], out, A); this.alb[j] = mix(this.alb[j], b * (.25 + .75 * ao), A); this.nrm[j] = mix(this.nrm[j], [nx, ny, nz][k], A); }
      this.a[G] = A + this.a[G] * (1 - A); this.H[G] = mix(this.H[G], this.H[G] * .5 + H[i], A);
    } return this;
  }
  both(o) { this.part({ ...o }); return this.part({ ...o, mirror: !o.mirror, seed: (o.seed ?? 3) + 11 }); }
  canvas(kind = 'lit') {
    const { w, h } = this, c = new OffscreenCanvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, g = v => Math.pow(clamp(v), 1 / 2.2) * 255; let mx = 1; if (kind === 'depth') for (const v of this.H) if (v > mx) mx = v;
    for (let i = 0; i < w * h; i++) { const j = i * 4, k = i * 3; if (kind === 'lit' || kind === 'albedo') { const s = kind === 'lit' ? this.rgb : this.alb; d[j] = g(s[k]); d[j + 1] = g(s[k + 1]); d[j + 2] = g(s[k + 2]); d[j + 3] = this.a[i] * 255; } else if (kind === 'normal') { d[j] = this.nrm[k] * 127 + 128; d[j + 1] = -this.nrm[k + 1] * 127 + 128; d[j + 2] = this.nrm[k + 2] * 127 + 128; d[j + 3] = 255; } else { d[j] = d[j + 1] = d[j + 2] = this.H[i] / mx * 255; d[j + 3] = 255; } }
    x.putImageData(im, 0, 0); return c;
  }
}
