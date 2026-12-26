"""The photo maker. It puts a top and a bottom on the photo of a person, on this computer only.

Start:  start.cmd            (or: python maker.py FOLDER, where FOLDER holds code, weights and people)
It listens on 127.0.0.1, so no other computer can reach it, and answers only the wardrobe site.
AI: FASHN VTON 1.5 (Apache 2.0). It makes tops and bottoms; shoes only take the colour that is asked for.
"""
import copy, email.parser, email.policy, gc, io, json, os, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOME = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PHOTO_MAKER_HOME", "D:/Wardrobe-ai"))
SITES = {"http://localhost:3000", "https://fitcheck-e1zl.onrender.com"} | set(filter(None, os.environ.get("PHOTO_MAKER_SITES", "").split(",")))
PORT, STEPS, MAX = int(os.environ.get("PHOTO_MAKER_PORT", "7861")), int(os.environ.get("PHOTO_MAKER_STEPS", "30")), 40 * 1024 * 1024
os.environ.setdefault("HF_HOME", os.path.join(HOME, "hf"))
sys.path.insert(0, os.path.join(HOME, "code", "fashn-vton-1.5-main", "src"))

import cv2, numpy as np, torch
import onnxruntime as ort
from PIL import Image, ImageFilter
from fashn_human_parser import FashnHumanParser, LABELS_TO_IDS
from fashn_vton.dwpose import DWposeDetector
from fashn_vton.pipeline import TryOnPipeline
from fashn_vton.tryon_mmdit import TryOnModel
from safetensors.torch import load_file

Image.MAX_IMAGE_PIXELS = 60_000_000


def one_at_a_time(m, x, *a, **k):
    """The model compares a picture with and without the garment. Doing one after the other halves the memory, with the same result."""
    n, on = x.shape[0], {i: v for i, v in k.items() if v is not None}
    c, u = (m.forward(x, *a, **on, mask=torch.full((n,), f, device=x.device, dtype=torch.bool))["x"] for f in (True, False)); return {"v_c": c, "v_u": u}


class Maker(TryOnPipeline):
    """The pose and body readers stay on the processor, so a 4 GB graphics card has room for the picture itself."""
    def _setup_tryon_model(self):
        # Read into ordinary memory first. Reading straight onto the card needs room for the weights twice.
        m = TryOnModel().to(torch.bfloat16); m.load_state_dict(load_file(os.path.join(self.weights_dir, "model.safetensors"))); gc.collect()
        self.tryon_model = m.to(self.device).eval(); torch.cuda.empty_cache(); m.forward_for_cfg = lambda *a, **k: one_at_a_time(m, *a, **k)
    def _setup_pose_model(self):
        seen = {}  # The same few people come back all the time, so their pose is read once.
        def pose(bgr):
            k = hash(bgr.tobytes())
            if k not in seen:
                if len(seen) > 20: seen.clear()
                seen[k] = DWposeDetector(checkpoints_dir=os.path.join(self.weights_dir, "dwpose"), device="cpu")(bgr); gc.collect()
            return copy.deepcopy(seen[k])
        self.pose_model = pose
    def _setup_hp_model(self): self.hp_model = FashnHumanParser(model_id=os.path.join(HOME, "weights", "parser"), device="cpu")


maker, people, bottoms, lock = None, {}, {}, threading.Lock()
TALL = 1500  # Height of a finished photo.
# Each pose: its picture, and the part of the scene that is kept.
POSES = {"Front": ("person.png", (.21, .02, .79, .98)), "Relaxed": ("relaxed.png", (.21, .02, .79, 1)), "Close": ("pocket.png", (.12, .02, .88, 1))}


def cutout(img):
    """How much of each pixel is the person, from 0 to 1. The body reader finds the person, and the picture itself draws the exact edge."""
    a = np.asarray(img).astype(np.float32) / 255; h, w = a.shape[:2]; k = max(1, round(h / 100))
    m = (maker.hp_model.predict(np.asarray(img)) > 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); big = st[1:, 4].max() if n > 1 else 0
    m = np.isin(lab, [i for i in range(1, n) if st[i, 4] > big * .02]).astype(np.float32); m = cv2.GaussianBlur(m, (0, 0), k * .35)
    # A guided filter: the soft mask follows the edges of the photo, in every colour.
    box = lambda x: cv2.boxFilter(x, -1, (2 * k + 1, 2 * k + 1)); mm, mI = box(m), box(a); eps = 2e-4
    cov = np.stack([box(a[..., c] * m) - mI[..., c] * mm for c in range(3)], -1); S = np.empty((h, w, 3, 3), np.float32)
    for x in range(3):
        for y in range(x, 3): S[..., x, y] = S[..., y, x] = box(a[..., x] * a[..., y]) - mI[..., x] * mI[..., y] + (eps if x == y else 0)
    q = np.linalg.solve(S, cov[..., None])[..., 0].astype(np.float32); r = box(mm - (q * mI).sum(-1)) + (box(q) * a).sum(-1)
    inside, near = cv2.erode(m, np.ones((k, k))), cv2.dilate(m, np.ones((k, k))); return np.clip(np.maximum(r, inside) * np.clip(near * 1.5, 0, 1), 0, 1)


def restore(out, was):
    """Enlarges the result and puts back the untouched face and hair of the original photo."""
    size = was.size; big = out.resize(size, Image.LANCZOS)
    a, b = np.asarray(big).astype(np.float32), np.asarray(was).astype(np.float32)
    seg = Image.fromarray(np.isin(maker.hp_model.predict(np.asarray(out)), [LABELS_TO_IDS["face"], LABELS_TO_IDS["hair"]]).astype(np.uint8) * 255).resize(size)
    m = np.asarray(seg.filter(ImageFilter.MinFilter(13)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32)[..., None] / 255
    # Only where both agree, so a high collar or a hood stays in front of the chin.
    near = np.asarray(Image.fromarray(np.uint8(np.clip(np.abs(a - b).max(-1), 0, 255))).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)[..., None]
    m = m * np.clip((40 - near) / 20, 0, 1); return a * (1 - m) + b * m


def finish(out, pose, plain=None):
    """The model without the background, framed the same way every time."""
    person, FRAME = people[pose], POSES[pose][1]; size = (round(TALL * person.width / person.height), TALL); a = restore(out, person.resize(size, Image.LANCZOS))
    # Pale shoes melt into the pale floor, so the edge is read from the photo before the shoes got their new colour.
    k = cutout(Image.fromarray(np.uint8(a)) if plain is None else plain.resize(size, Image.LANCZOS)); k = np.clip((k - .3) / .6, 0, 1)[..., None]
    # The pale studio wall shows through half-covered edge pixels. Take it out again, or a light rim stays.
    wall = np.median(a[:60].reshape(-1, 3), 0); a = np.where(k > .02, np.clip((a - wall * (1 - k)) / np.maximum(k, .02), 0, 255), a)
    img = Image.fromarray(np.uint8(np.concatenate([a, k * 255], -1)), "RGBA"); w, h = size
    return img.crop((round(FRAME[0] * w), round(FRAME[1] * h), round(FRAME[2] * w), round(FRAME[3] * h)))



def shoes(img, colour):
    """Gives the shoes in the photo another colour and keeps their light and shade."""
    a = np.asarray(img).astype(np.float32) / 255; seg = maker.hp_model.predict(np.asarray(img))
    m = Image.fromarray(((seg == LABELS_TO_IDS["feet"]) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)); m = np.asarray(m).astype(np.float32)[..., None] / 255
    if m.sum() < 50: return img
    on = m[..., 0] > .5; light = a.max(-1); lo, hi = np.percentile(light[on], [3, 90]); shade = np.clip((light - lo) / max(hi - lo, .05), 0, 1)[..., None]
    want = np.array([int(colour[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
    return Image.fromarray(np.uint8(np.clip(a * (1 - m) + want * (.45 + .55 * shade) * m, 0, 1) * 255))


def dress(top, bottom, colour, who=None, pose="Front"):
    t0 = time.time()
    with lock:
        me = open_image(who) if who else people[pose]
        if who: me.thumbnail((1600, 1600), Image.LANCZOS)
        out = me
        if bottom:
            key = hash((who or pose, bottom))
            if key not in bottoms:
                if len(bottoms) > 12: bottoms.clear()
                # The same trousers under another top need only one pass.
                bottoms[key] = run(me, open_image(bottom), "bottoms")
            out = bottoms[key]
        if top: out = run(out, open_image(top), "tops")
        plain = out
        if colour: out = shoes(out, colour)
        out = Image.fromarray(np.uint8(restore(out, me))) if who else finish(out, pose, plain)
    print(f"Photo made in {time.time() - t0:.0f} s", flush=True); b = io.BytesIO(); out.save(b, "WEBP", quality=92); return b.getvalue()


def run(who, garment, category):
    try: return maker(person_image=who, garment_image=garment, category=category, garment_photo_type="flat-lay", num_timesteps=STEPS).images[0]
    finally: gc.collect(); torch.cuda.empty_cache()


def open_image(b): return Image.open(io.BytesIO(b)).convert("RGB")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def answer(self, code, body=b"", kind="application/json"):
        if isinstance(body, dict): body = json.dumps(body).encode()
        self.send_response(code); o = self.headers.get("Origin")
        if o in SITES: self.send_header("Access-Control-Allow-Origin", o); self.send_header("Access-Control-Allow-Private-Network", "true"); self.send_header("Access-Control-Allow-Methods", "GET, POST")
        self.send_header("Vary", "Origin"); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def allowed(self):
        # Other websites open in the same browser must not be able to use the graphics card.
        if self.headers.get("Origin") in SITES and self.headers.get("Host") in (f"127.0.0.1:{PORT}", f"localhost:{PORT}"): return True
        self.close_connection = True; self.answer(403, {"error": "This program only answers your wardrobe site."}); return False
    def do_OPTIONS(self): self.allowed() and self.answer(204)
    def do_GET(self): self.allowed() and self.answer(*((200, {"ready": True}) if self.path == "/ready" else (404, {"error": "Not found."})))
    def do_POST(self):
        if not self.allowed(): return
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if self.path != "/dress" or not 0 < n <= MAX: self.close_connection = True; return self.answer(400, {"error": "The request was not understood."})
            m = email.parser.BytesParser(policy=email.policy.HTTP).parsebytes(b"Content-Type: " + self.headers["Content-Type"].encode() + b"\r\n\r\n" + self.rfile.read(n))
            f = {p.get_param("name", header="content-disposition"): p.get_payload(decode=True) for p in m.iter_parts()}; c, pose = (f.get("shoes") or b"").decode(), (f.get("pose") or b"Front").decode()
            if not (f.get("top") or f.get("bottom")) or (c and not (len(c) == 7 and c[0] == "#" and all(x in "0123456789abcdefABCDEF" for x in c[1:]))): return self.answer(400, {"error": "A photo needs a top or a bottom."})
            if pose not in people: return self.answer(400, {"error": "The photo maker does not know this pose."})
            self.answer(200, dress(f.get("top"), f.get("bottom"), c, f.get("person"), pose), "image/webp")
        except torch.cuda.OutOfMemoryError: torch.cuda.empty_cache(); self.answer(507, {"error": "The graphics card is out of memory. Close games or other heavy programs and try again."})
        except (ConnectionError, BrokenPipeError): pass
        except Exception as e: print("Failed:", repr(e), flush=True); self.answer(500, {"error": "This photo could not be made."})


if __name__ == "__main__":
    if not torch.cuda.is_available(): print("No NVIDIA graphics card was found. Photos will take many minutes each.")
    ort.set_default_logger_severity(3)
    maker = Maker(weights_dir=os.path.join(HOME, "weights")); people = {k: Image.open(p).convert("RGB") for k, (n, _) in POSES.items() if os.path.exists(p := os.path.join(HOME, "people", n))}
    print(f"Ready. Keep this window open while you want new photos. ({PORT})", flush=True); ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
