"""Turns the MakeHuman body and garments into small files for the web studio.

python tools/body/convert.py <assets folder> <out folder>
The assets folder holds mh/ (files from the makehuman repository) and src/ (unpacked asset packs). See tools/body/README.md.
Every garment is bound to points of the body, so one garment fits both people and follows every pose.
"""
import collections, glob, json, os, re, struct, sys
import numpy as np

A, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
D = A + "/mh/makehuman/data/"
os.makedirs(OUT, exist_ok=True)

def obj(path):
    """Points, texture points and faces as lists of (point, texture point), plus the group of each face."""
    v, t, f, g, cur = [], [], [], [], ""
    for l in open(path, errors="ignore"):
        p = l.split()
        if not p: continue
        if p[0] == "v": v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt": t.append([float(x) for x in p[1:3]])
        elif p[0] == "g": cur = p[1] if len(p) > 1 else ""
        elif p[0] == "f":
            f.append([(int(a.split("/")[0]) - 1, int(a.split("/")[1]) - 1 if "/" in a and a.split("/")[1] else 0) for a in p[1:]]); g.append(cur)
    return np.array(v), np.array(t or [[0, 0]]), f, g

base, buv, bfaces, bgroups = obj(D + "3dobjs/base.obj")
def target(name):
    d = np.zeros_like(base)
    for l in open(D + "targets/macrodetails/" + name + ".target"):
        p = l.split()
        if len(p) == 4 and not l.startswith("#"): d[int(p[0])] = [float(x) for x in p[1:]]
    return d
MIX = {
    "man": [("caucasian-male-young", .5), ("asian-male-young", .25), ("african-male-young", .25), ("universal-male-young-averagemuscle-averageweight", .45), ("universal-male-young-averagemuscle-minweight", .55), ("proportions/male-young-averagemuscle-averageweight-idealproportions", .55)],
    "woman": [("caucasian-female-young", .5), ("asian-female-young", .25), ("african-female-young", .25), ("universal-female-young-averagemuscle-averageweight", .8), ("universal-female-young-averagemuscle-minweight", .2), ("proportions/female-young-averagemuscle-averageweight-idealproportions", .55)],
}
BODY = {k: base + sum(w * target(n) for n, w in m) for k, m in MIX.items()}

# Skeleton: fingers, toes and face bones are folded into the bone they hang from.
rig = json.load(open(D + "rigs/default.mhskel")); weights = json.load(open(D + "rigs/default_weights.mhw"))["weights"]
KEEP = re.compile(r"^(root|pelvis\.[LR]|(upper|lower)leg0[12]\.[LR]|foot\.[LR]|spine0[1-5]|clavicle\.[LR]|shoulder01\.[LR]|(upper|lower)arm0[12]\.[LR]|wrist\.[LR]|neck0[123]|head)$")
order = []
def walk(p):
    for n, b in rig["bones"].items():
        if b["parent"] == p: order.append(n); walk(n)
walk(None)
kept = [n for n in order if KEEP.match(n)]
def home(n):
    while n not in kept: n = rig["bones"][n]["parent"]
    return n
W = np.zeros((len(base), len(kept)))
for n, l in weights.items():
    for v, w in l: W[v, kept.index(home(n))] += w
W[W.sum(1) == 0, 0] = 1
W /= W.sum(1, keepdims=True)
def bones(P):
    j = lambda n: P[rig["joints"][n]].mean(0)
    return [{"name": n, "parent": kept.index(home(rig["bones"][n]["parent"])) if rig["bones"][n]["parent"] else -1, "at": (j(rig["bones"][n]["head"]) * .1).round(5).tolist(), "to": (j(rig["bones"][n]["tail"]) * .1).round(5).tolist()} for n in kept]

def normals(P, faces):
    N = np.zeros_like(P); tri = np.array([(f[0][0], f[k][0], f[k + 1][0]) for f in faces for k in range(1, len(f) - 1)]); n = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    for c in range(3):
        for k in range(3): N[:, c] += np.bincount(tri[:, k], n[:, c], len(P))
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
skin_faces = [f for f, g in zip(bfaces, bgroups) if g == "body"]
skin_ids = np.array(sorted({a for f in skin_faces for a, _ in f}))
SKIN_N = {k: normals(P, skin_faces) for k, P in BODY.items()}

def binding(path):
    """Each garment point as three body points, weights and an offset; also the body points the garment hides."""
    rows, scale, gone, mode, dele = [], [None] * 3, set(), "", set()
    for l in open(path, errors="ignore"):
        p = l.split()
        if not p or p[0].startswith("#"): continue
        if p[0] in ("x_scale", "y_scale", "z_scale"): scale["xyz".index(p[0][0])] = (int(p[1]), int(p[2]), float(p[3])); continue
        if p[0] == "verts": mode = "v"; continue
        if p[0] == "delete_verts": mode = "d"; continue
        if p[0] == "weights": mode = ""
        if not re.match(r"^-?\d", p[0]): continue
        if mode == "v":
            if len(p) == 1: rows.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            elif len(p) >= 6: rows.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]] if len(p) >= 9 else [0, 0, 0]))
        elif mode == "d":
            k = 0
            while k < len(p):
                if k + 2 < len(p) and p[k + 1] == "-": dele.update(range(int(p[k]), int(p[k + 2]) + 1)); k += 3
                else: dele.add(int(p[k])); k += 1
    ix, w, d = (np.array([r[i] for r in rows]) for i in range(3))
    return ix, w, d, scale, dele
def fit(b, P):
    ix, w, d, scale, _ = b
    s = np.array([abs(P[a[0], i] - P[a[1], i]) / a[2] if a else 1 for i, a in enumerate(scale)])
    return (P[ix] * w[..., None]).sum(1) + d * s

def pieces(n, faces):
    par = list(range(n))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for f in faces:
        for a, _ in f[1:]: par[find(a)] = find(f[0][0])
    return np.array([find(i) for i in range(n)])

def write(name, person, P, T, faces, tight, w, extra):
    """One vertex per point and texture point pair. Layout: position, tight position, normal, texture point, bones, weights, triangles."""
    key, idx = {}, []
    for f in faces:
        i = [key.setdefault(c, len(key)) for c in f]
        for k in range(1, len(i) - 1): idx += [i[0], i[k], i[k + 1]]
    vs, ts = np.array([k[0] for k in key]), np.array([k[1] for k in key]); n = len(vs)
    N = normals(P, faces)[vs]
    top = np.argsort(-w[vs], 1)[:, :4]; tw = np.take_along_axis(w[vs], top, 1); tw = np.round(tw / tw.sum(1, keepdims=True) * 255).astype(int); tw[:, 0] += 255 - tw.sum(1)
    nb = np.zeros((n, 4), "i1"); nb[:, :3] = np.clip(N * 127, -127, 127).round()
    uv = T[ts].copy()
    data = b"".join([(P[vs] * .1).astype("<f4").tobytes(), (tight[vs] * .1).astype("<f4").tobytes(), nb.tobytes(), uv.astype("<f4").tobytes(), top.astype("u1").tobytes(), tw.astype("u1").tobytes(), np.array(idx).astype("<u2" if n < 65536 else "<u4").tobytes()])
    open(f"{OUT}/{name}.{person}.bin", "wb").write(data)
    return {"n": n, "tris": len(idx) // 3, "wide": n >= 65536, **extra}, vs

def hug(P, faces, person, gap=.055):
    """Where each point would sit if the garment were pressed onto the skin. Used for whatever is worn underneath something else."""
    B, N = BODY[person][skin_ids].astype("f4"), SKIN_N[person][skin_ids].astype("f4"); out = np.zeros_like(P); bb = (B * B).sum(1)
    for a in range(0, len(P), 2000):
        q = P[a:a + 2000].astype("f4"); d = np.maximum((q * q).sum(1)[:, None] + bb - 2 * q @ B.T, 0); k = np.argpartition(d, 6, 1)[:, :6]; ww = 1 / (np.take_along_axis(d, k, 1) + 1e-3); ww /= ww.sum(1, keepdims=True)
        out[a:a + 2000] = ((B[k] + N[k] * gap) * ww[..., None]).sum(1)
    D_ = out - P; e = np.array([(x[0], y[0]) for f in faces for x, y in zip(f, f[1:] + f[:1])]); e = np.vstack([e, e[:, ::-1]]); deg = 1 + np.bincount(e[:, 0], minlength=len(P))
    for _ in range(6): D_ = np.stack([(D_[:, c] + np.bincount(e[:, 0], D_[e[:, 1], c], len(P))) / deg for c in range(3)], 1)
    return P + D_

def covered(ids, G, person):
    """The body points of a list that cloth really lies over. The library's lists were made for whole suits, so they also name open necks and legs."""
    ids = np.array(ids); B, N = BODY[person][ids], SKIN_N[person][ids]; ok = np.zeros(len(ids), bool)
    for a in range(0, len(ids), 400):
        d = G[None] - B[a:a + 400, None]; L = np.linalg.norm(d, axis=2); ok[a:a + 400] = (((d * N[a:a + 400, None]).sum(2) / np.maximum(L, 1e-6) > .72) & (L < 1.3)).sum(1) >= 2
    return ids[ok].tolist()

def lengthen(G, w, person):
    """Turns a tailored jacket into an overcoat: everything below the pockets is drawn down to the knee, a little wider, and hangs from the hips."""
    names = [b["name"] for b in man["people"][person]["bones"]]; arm = w[:, [i for i, n in enumerate(names) if re.match("(upperarm|lowerarm|wrist|finger|metacarpal|clavicle|shoulder)", n)]].sum(1); low = G[arm < .3][:, 1].min(); y0 = low + 1.1; knee = next(b["at"][1] for b in man["people"][person]["bones"] if b["name"] == "lowerleg01.L") * 10 - .7
    G = G.copy(); d = np.maximum(y0 - G[:, 1], 0) * (arm < .3); t = np.clip(d / (y0 - low), 0, 1); k = (y0 - knee) / (y0 - low); G[:, 1] = np.where(d > 0, y0 - d * (1 + (k - 1) * t), G[:, 1]); G[:, 0] *= 1 + .2 * t; G[:, 2] = G[:, 2] * (1 + .3 * t) + .06 * t; print(person, "knee at", round(knee / 10 + .07, 3))
    return G, t

def settle(G, faces, person):
    """Lays the hood down on the back, close to the neck, and evens out the creases of the hoodie."""
    G = G.copy(); at = {b["name"]: np.array(b["at"]) * 10 for b in man["people"][person]["bones"]}; neck, y0 = at["neck01"], at["neck01"][1] - .35
    e = np.array([(x[0], y[0]) for f in faces for x, y in zip(f, f[1:] + f[:1])]); e = np.vstack([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(G)), 1); edge = np.zeros(len(G), bool)
    c = {}
    for f in faces:
        for x, y in zip(f, f[1:] + f[:1]): k = (min(x[0], y[0]), max(x[0], y[0])); c[k] = c.get(k, 0) + 1
    for (a, b), n in c.items():
        if n == 1: edge[[a, b]] = True
    k = np.clip((G[:, 1] - y0) / .5, 0, 1); G[:, 0] *= 1 - .36 * k * np.clip((np.abs(G[:, 0]) - .55) / .8, 0, 1); G[:, 1] -= k * .28 * np.clip((np.abs(G[:, 0]) - .5) / .8, 0, 1)
    for _ in range(14):
        S = np.stack([np.bincount(e[:, 0], G[e[:, 1], i], len(G)) / deg for i in range(3)], 1); G = np.where(edge[:, None], G, G * .45 + S * .55)
    return G

# Cloth is shaped on the figure as it stands (pose.json, made by pose.mjs), then carried back to the library's pose.
POSED = {k: np.array(v) for k, v in json.load(open(OUT + "/pose.json")).items()}
NAMES = kept
ARM = [i for i, n in enumerate(NAMES) if re.match("(upperarm|lowerarm|wrist)", n)]
SIDE = {s: [i for i, n in enumerate(NAMES) if re.match("(upperleg|lowerleg|foot)", n) and n.endswith(s)] for s in "LR"}
def frames(w, who):
    M = np.einsum("vb,brc->vrc", w, POSED[who]); M[:, :, 3] *= 10; return M
def stand(P, w, who): M = frames(w, who); return np.einsum("vrc,vc->vr", M[:, :, :3], P) + M[:, :, 3]
def rest(Q, w, who): M = frames(w, who); return np.linalg.solve(M[:, :, :3], (Q - M[:, :, 3])[..., None])[..., 0]
def edges(faces, n):
    e = np.array([(x[0], y[0]) for f in faces for x, y in zip(f, f[1:] + f[:1])]); return np.vstack([e, e[:, ::-1]])
def even(V, e, times, k=.6, w=None):
    """Evens out values over neighbouring points."""
    deg = np.maximum(np.bincount(e[:, 0], minlength=len(V)), 1); m = k if w is None else (k * w)[:, None]
    for _ in range(times): V = V + m * (np.stack([np.bincount(e[:, 0], V[e[:, 1], c], len(V)) for c in range(V.shape[1])], 1) / deg[:, None] - V)
    return V
def relax_shoulders(who):
    """Lowered arms leave a ball of muscle at the shoulder. This lets it settle into a normal slope."""
    P, ids = BODY[who], skin_ids; Q = stand(P, W, who); at = {b["name"]: np.array(b["at"]) * 10 for b in man["people"][who]["bones"]}; e = edges(skin_faces, len(P)); w = np.zeros(len(P))
    for s in "LR":
        i = NAMES.index("upperarm01." + s); c = POSED[who][i][:, :3] @ at["upperarm01." + s] + POSED[who][i][:, 3] * 10; d = np.linalg.norm(Q - c, axis=1); w = np.maximum(w, np.clip((2.1 - d) / 1.1, 0, 1))
    mask = np.zeros(len(P)); mask[ids] = 1; Q2 = even(Q, e, 34, .6, w * mask); out = P.copy(); m = (w * mask) > 0; out[m] = rest(Q2[m], W[m], who); return out

def outside(Q, w, who, gap):
    """Moves points that went into the body back out."""
    B = stand(BODY[who], W, who); N = normals(B, skin_faces)[skin_ids].astype("f4"); B = B[skin_ids].astype("f4"); bb = (B * B).sum(1); Q = Q.copy()
    for a in range(0, len(Q), 2000):
        q = Q[a:a + 2000].astype("f4"); d = (q * q).sum(1)[:, None] + bb - 2 * q @ B.T; k = np.argpartition(d, 4, 1)[:, :4]; n = N[k].mean(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); far = ((q[:, None] - B[k]) * n[:, None]).sum(2).mean(1); near = np.take_along_axis(d, k, 1).min(1) < 1.2
        Q[a:a + 2000] += np.where(near & (far < gap), gap - far, 0)[:, None] * n
    return Q

def together(Q, D_, reach):
    """Cloth that lies close together moves together, so trims, plackets and pockets stay on the garment."""
    q = Q.astype("f4"); qq = (q * q).sum(1); out = np.zeros_like(D_)
    for a in range(0, len(q), 1500):
        d = np.maximum(qq[a:a + 1500, None] + qq - 2 * q[a:a + 1500] @ q.T, 0); g = np.exp(-d / (2 * reach * reach)); g[d > (3 * reach) ** 2] = 0; out[a:a + 1500] = (g @ D_) / g.sum(1, keepdims=True)
    return out

def hang(Q, on, top, low, axis, close, give):
    """Lets cloth fall straight from its widest place: going down, the outline may only narrow slowly."""
    B, L = 48, 44; c = axis(Q[:, 1]); dx, dz = Q[:, 0] - c[:, 0], Q[:, 2] - c[:, 1]; rad = np.hypot(dx, dz); th = ((np.arctan2(dz, dx) / (2 * np.pi)) % 1) * B; y = np.clip((top - Q[:, 1]) / (top - low), 0, 1) * (L - 1); m = on & (Q[:, 1] < top + .15)
    R = np.zeros((L, B)); np.maximum.at(R, (y[m].round().astype(int), th[m].astype(int) % B), rad[m])
    for _ in range(8): R = np.where(R > 0, R, np.maximum(np.maximum(np.roll(R, 1, 1), np.roll(R, -1, 1)), np.maximum(np.vstack([R[:1], R[:-1]]), np.vstack([R[1:], R[-1:]]))))
    S = R.copy()
    for i in range(1, L): S[i] = np.maximum(R[i], S[i - 1] * (1 - close))
    add = (S - R) * give
    for _ in range(3): add = (add + np.roll(add, 1, 1) + np.roll(add, -1, 1) + np.vstack([add[:1], add[:-1]]) + np.vstack([add[1:], add[-1:]])) / 5
    # Falling cloth gathers in a few soft folds that grow towards the hem.
    a = np.arange(B) / B * 2 * np.pi; f = (np.sin(a * 5 + .7) + .6 * np.sin(a * 8 + 2.1) + .4 * np.sin(a * 13 + 4)) / 2; add = add + (np.linspace(0, 1, L)[:, None] ** 1.4) * f[None] * .055 * give
    i0 = np.floor(y).astype(int); i1 = np.minimum(i0 + 1, L - 1); j0 = np.floor(th).astype(int) % B; j1 = (j0 + 1) % B; u, v = y - i0, th - np.floor(th)
    A_ = (add[i0, j0] * (1 - v) + add[i0, j1] * v) * (1 - u) + (add[i1, j0] * (1 - v) + add[i1, j1] * v) * u; A_ = np.where(m, A_, 0) * np.clip((top - Q[:, 1]) / .5, 0, 1)
    out = Q.copy(); out[:, 0] += dx / np.maximum(rad, 1e-6) * A_; out[:, 2] += dz / np.maximum(rad, 1e-6) * A_; return out

# Room between the skin and what is worn over other clothes.
GAPS = {"knit": .16, "rib": .16, "hoodie": .2, "cardigan": .2, "puffer": .24, "coat": .26, "blazer": .2, "blazer_double": .2, "jeans": .14, "trousers_wide": .14}
# How much each garment is evened out, how fast it narrows going down, and how far it follows that fall.
DRAPE = {"tee": (16, .0025, .9), "tee_long": (16, .004, .85), "polo": (3, .003, .3), "shirt": (10, .004, .8), "shirt_plain": (14, .003, .85), "knit": (6, .005, .8), "rib": (6, .005, .8), "hoodie": (1, .006, .6), "cardigan": (8, .006, .75), "puffer": (2, .004, .6), "coat": (6, .002, 0), "blazer": (6, .007, .55), "blazer_double": (6, .007, .55), "jeans": (14, .004, .9), "jeans_loose": (1, .004, .5), "trousers": (3, .008, .5), "trousers_wide": (6, .003, .85)}
def drape(name, G0, faces0, w0, who):
    # Panels that only touch are joined first, or the seams would open.
    _, first, inv = np.unique((G0 / .03).round().astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); n = np.bincount(inv)
    mean = lambda V: np.stack([np.bincount(inv, V[:, c], len(n)) / n for c in range(V.shape[1])], 1)
    G, w = mean(G0), mean(w0); faces = [[(int(inv[a]), c) for a, c in f] for f in faces0]; return G0 + (drape_(name, G, faces, w, who) - G)[inv]

def drape_(name, G, faces, w, who):
    times, close, give = DRAPE[name]; Q = stand(G, w, who); Q0 = Q.copy(); e = edges(faces, len(G)); at = {b["name"]: np.array(b["at"]) * 10 for b in man["people"][who]["bones"]}
    # Buttons, badges and pockets that are separate parts keep their shape and ride on the cloth.
    comp = pieces(len(G), faces); sizes = np.bincount(comp, minlength=len(G)); big = sizes[comp] > 400; arm = w[:, ARM].sum(1); neck = at["neck01"][1] + (9 if name == "hoodie" else 0); bottom = name in ("jeans", "jeans_loose", "trousers", "trousers_wide")
    calm = np.where(big, 1, 0) * (1 if bottom else np.maximum(np.clip((neck - 1.25 - Q[:, 1]) / .5, 0, 1), np.clip((np.abs(Q[:, 0]) - .95) / .45, 0, 1))); 
    if name in ("coat", "blazer", "blazer_double", "cardigan", "puffer"):
        # Open fronts, vents and hems stay as they were cut.
        c = collections.Counter((min(a, b), max(a, b)) for a, b in e[:len(e) // 2]); rim = np.zeros(len(G)); rim[[i for k, n in c.items() if n == 1 for i in k]] = 1
        for _ in range(3): rim = np.maximum(rim, even(rim[:, None], e, 1, 1)[:, 0])
        calm = calm * (1 - np.clip(rim * 1.5, 0, 1)) * (np.clip((Q[:, 1] - at["root"][1]) / 1.5, 0, 1) if name == "coat" else 1)
    Q = even(Q, e, times, .6, calm); up = (Q[:, 1] > at["root"][1])[:, None]; Q = np.where(up | (name != "coat"), outside(Q, w, who, GAPS.get(name, .09)), Q)
    if bottom:
        crotch = at["upperleg01.L"][1] - .9; low = Q[:, 1].min()
        for s in "LR":
            on = (Q[:, 0] > 0) == (Q0[:, 0][w[:, SIDE[s]].sum(1) > .8].mean() > 0); h, k, f = (stand(at[n][None], np.eye(len(NAMES))[[NAMES.index(n)]], who)[0] for n in ("upperleg01." + s, "lowerleg01." + s, "foot." + s)); axis = lambda y, h=h, k=k, f=f: np.stack([np.interp(y, [f[1], k[1], h[1]], [f[i], k[i], h[i]]) for i in (0, 2)], 1)
            Q = hang(Q, on, crotch, low, axis, close, give)
    else:
        on = arm < .35; z = Q[on & (Q[:, 1] < neck - 2)][:, 2]; mid = (z.min() + z.max()) / 2; chest = at["upperarm01.L"][1] - 1.55; low = Q[on][:, 1].min(); Q = hang(Q, on, chest, low, lambda y: np.stack([np.zeros_like(y), np.full_like(y, mid)], 1), close, give)
    Q = np.where(big[:, None], even(Q, e, 3, .5, calm), Q)  # collars and necklines keep their shape
    D_ = Q - Q0; main, small = np.where(big)[0], np.where(~big)[0]
    if len(small):
        for c in np.unique(comp[small]):
            ids = small[comp[small] == c]; o = Q0[ids].mean(0); k = np.argsort(((Q0[main] - o) ** 2).sum(1))[:6]; D_[ids] = D_[main[k]].mean(0)
    return rest(Q0 + together(Q0, D_, .07 if name in ("shirt", "shirt_plain", "blazer", "coat") else .11), w, who)

SYS, S1, S2, P2, H2, H3, SU = (f"{A}/src/{x}/clothes/" for x in ("makehuman_system_assets_cc0", "shirts01_cc0", "shirts02_ccby", "pants02_ccby", "shoes02_ccby", "shoes03_ccby", "suits01_cc0"))
upper, lower = (lambda n, lo, hi: lo > -.5), (lambda n, lo, hi: lo < -5)
every = lambda n, lo, hi: True
def socks(n, lo, hi): return hi < -6.4
# name: folder, which separate parts of the file to keep
GARMENTS = {
    "tee": (SYS + "male_casualsuit06", upper), "tee_long": (SYS + "male_casualsuit02", upper), "polo": (S1 + "namuhekam_male_polo_shirt", every),
    "shirt": (SYS + "male_casualsuit03", upper), "shirt_plain": (S2 + "elvs_male_shirt_untucked_bd1", every),
    "knit": (S2 + "mindfront_knitted_sweater_02", every), "rib": (S1 + "toigo_fisherman_sweater", every), "hoodie": (S2 + "elvs_hooded_sweat_jacket1", every), "cardigan": (S2 + "mindfront_lusekofta", every),
    "puffer": (SYS + "male_casualsuit05", lambda n, lo, hi: n == 1659), "coat": (SU + "toigo_male_double-breasted_suit", lambda n, lo, hi: n == 1694 or (n < 100 and lo > 1.5 and hi < 3.2)),
    "jeans": (P2 + "punkduck_male_classic_jeans", every), "jeans_loose": (P2 + "mindfront_male_trousers_1", every), "trousers": (P2 + "mindfront_male_trousers_2", every), "trousers_wide": (P2 + "elvs_male_trouser", every),
    "sneakers": (H2 + "culturalibre_sneakers", every), "tennis": (H2 + "punkduck_tennis_shoes", socks), "runners": (H2 + "punkduck_running_shoes_01", every), "monk": (H2 + "mindfront_shoes_monk_strap_male", lambda n, lo, hi: n != 540), "oxford": (H2 + "mindfront_shoes_oxford_male", lambda n, lo, hi: n != 184), "biker": (H3 + "mindfront_shoes_biker_boots_male", every), "boots": (H3 + "punkduck_medieval_boots", every), "sandals": (H2 + "elvs_male_flip_flop_sandals1", every),
    "blazer": (SU + "toigo_male_suit_3", lambda n, lo, hi: n == 4256 or (n < 100 and lo > 2 and hi < 3.2)), "blazer_double": (SU + "toigo_male_double-breasted_suit", lambda n, lo, hi: n == 1694 or (n < 100 and lo > 1.5 and hi < 3.2)),
    "suit_a": (SYS + "male_elegantsuit01", every), "suit_b": (SU + "toigo_male_suit_3", every), "suit_c": (SU + "toigo_male_double-breasted_suit", every), "suit_d": (SU + "toigo_suit_with_dinner_jacket", every), "suit_e": (SU + "toigo_male_suit_tie_and_jacket", every),
    "hair_man": (f"{A}/src/makehuman_system_assets_cc0/hair/short01", every), "hair_man2": (f"{A}/src/makehuman_system_assets_cc0/hair/short04", every), "hair_woman": (f"{A}/src/makehuman_system_assets_cc0/hair/ponytail01", every), "hair_woman2": (f"{A}/src/makehuman_system_assets_cc0/hair/long01", every),
    "brows": (f"{A}/src/makehuman_system_assets_cc0/eyebrows/eyebrow006", every), "lashes": (f"{A}/src/makehuman_system_assets_cc0/eyelashes/eyelashes02", every), "eyes": (f"{A}/src/makehuman_system_assets_cc0/eyes/high-poly", every),
}
man = json.load(open(OUT + "/manifest.json")) if os.path.exists(OUT + "/manifest.json") else {"meshes": {}}
mid = lambda P, *n: (np.mean([P[rig["joints"][x]].mean(0) for x in n], 0) * .1).round(5).tolist()
man["people"] = {k: {"face": {"eyeL": mid(P, "eye.L____head"), "eyeR": mid(P, "eye.R____head"), "mouth": mid(P, *[x for x in rig["joints"] if x.startswith("oris0")])}, "bones": bones(P), "height": float((P[skin_ids, 1].max() - P[skin_ids, 1].min()) * .1), "floor": float(P[skin_ids, 1].min() * .1)} for k, P in BODY.items()}
RAW = dict(BODY)
for k in BODY: BODY[k] = relax_shoulders(k)
SKIN_N.update({k: normals(P, skin_faces) for k, P in BODY.items()})
for who, P in BODY.items():
    if ONLY and "body" not in ONLY: break
    m, vs = write("body", who, P, buv, skin_faces, P, W, {}); man["meshes"]["body"] = m
    np.array(vs).astype("<u2").tofile(f"{OUT}/body.points.bin")
for name, (folder, want) in GARMENTS.items():
    if ONLY and name not in ONLY: continue
    clo = (glob.glob(folder + "/*.mhclo") or [None])[0]
    if not clo: print("no garment file in", folder); continue
    ref = re.search(r"^obj_file\s+(\S+)", open(clo, errors="ignore").read(), re.M)
    v, t, faces, _ = obj(folder + "/" + ref[1]); b = binding(clo)
    if len(b[0]) != len(v): print("points do not match", name, len(b[0]), len(v)); continue
    comp = pieces(len(v), faces); y = v[:, 1]; keep = {c for c in set(comp) if want(int((comp == c).sum()), y[comp == c].min(), y[comp == c].max())}
    faces = [f for f in faces if comp[f[0][0]] in keep]; used = np.array(sorted({a for f in faces for a, _ in f})); re_ = {o: i for i, o in enumerate(used)}; faces = [[(re_[a], c) for a, c in f] for f in faces]
    w = (W[b[0]] * np.abs(b[1])[..., None]).sum(1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    wears = not re.match("hair|brows|lashes|eyes", name)
    for who, P in RAW.items():
        G = fit(b, P)[used]
        own = w[used]
        if name == "coat":
            G, t_ = lengthen(G, own, who); hip = next(i for i, x in enumerate(man["people"][who]["bones"]) if x["name"] == "root"); k = np.clip(t_ * 1.6, 0, 1)[:, None] * .92; own = own * (1 - k); own[:, hip] += k[:, 0]
        if name == "hoodie": G = settle(G, faces, who)
        if name == "hair_woman2": k = np.clip((6.1 - G[:, 1]) / 1.2, 0, 1); G = G.copy(); G[:, 2] -= k * np.where(G[:, 2] < .35, .72, 0); G[:, 1] = np.where(G[:, 1] < 6, 6 - (6 - G[:, 1]) * .5, G[:, 1])
        if name in DRAPE: G = drape(name, G, faces, own, who)
        hides = [int(i) for i in b[4] if i < 13380] if wears else []
        if hides and "suit" in clo: hides = covered(hides, G, who)
        both = sorted(set(hides) & set(both)) if who == "woman" and wears else hides
        m, _ = write(name, who, G, t, faces, hug(G, faces, who) if wears else G, own, {"hides": sorted(both)} if wears else {})
    man["meshes"][name] = m; json.dump(man, open(OUT + "/manifest.json", "w"), separators=(",", ":")); print(name, m["n"], m["tris"], len(m.get("hides", [])), G.min(0).round(2), G.max(0).round(2), flush=True)
json.dump(man, open(OUT + "/manifest.json", "w"), separators=(",", ":"))
