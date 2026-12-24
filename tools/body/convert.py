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
    "hair_man": (f"{A}/src/makehuman_system_assets_cc0/hair/short02", every), "hair_man2": (f"{A}/src/makehuman_system_assets_cc0/hair/short04", every), "hair_woman": (f"{A}/src/makehuman_system_assets_cc0/hair/bob01", every), "hair_woman2": (f"{A}/src/makehuman_system_assets_cc0/hair/bob02", every),
    "brows": (f"{A}/src/makehuman_system_assets_cc0/eyebrows/eyebrow006", every), "lashes": (f"{A}/src/makehuman_system_assets_cc0/eyelashes/eyelashes02", every), "eyes": (f"{A}/src/makehuman_system_assets_cc0/eyes/high-poly", every),
}
man = json.load(open(OUT + "/manifest.json")) if os.path.exists(OUT + "/manifest.json") else {"meshes": {}}
mid = lambda P, *n: (np.mean([P[rig["joints"][x]].mean(0) for x in n], 0) * .1).round(5).tolist()
man["people"] = {k: {"face": {"eyeL": mid(P, "eye.L____head"), "eyeR": mid(P, "eye.R____head"), "mouth": mid(P, *[x for x in rig["joints"] if x.startswith("oris0")])}, "bones": bones(P), "height": float((P[skin_ids, 1].max() - P[skin_ids, 1].min()) * .1), "floor": float(P[skin_ids, 1].min() * .1)} for k, P in BODY.items()}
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
    for who, P in BODY.items():
        G = fit(b, P)[used]
        own = w[used]
        if name == "coat":
            G, t_ = lengthen(G, own, who); hip = next(i for i, x in enumerate(man["people"][who]["bones"]) if x["name"] == "root"); k = np.clip(t_ * 1.6, 0, 1)[:, None] * .92; own = own * (1 - k); own[:, hip] += k[:, 0]
        hides = [int(i) for i in b[4] if i < 13380] if wears else []
        if hides and "suit" in clo: hides = covered(hides, G, who)
        both = sorted(set(hides) & set(both)) if who == "woman" and wears else hides
        m, _ = write(name, who, G, t, faces, hug(G, faces, who) if wears else G, own, {"hides": sorted(both)} if wears else {})
    man["meshes"][name] = m; json.dump(man, open(OUT + "/manifest.json", "w"), separators=(",", ":")); print(name, m["n"], m["tris"], len(m.get("hides", [])), G.min(0).round(2), G.max(0).round(2), flush=True)
json.dump(man, open(OUT + "/manifest.json", "w"), separators=(",", ":"))
