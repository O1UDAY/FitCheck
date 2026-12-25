// Puts the browser runtimes and vision models in public/ so nothing loads from a third party.
import { createHash } from "node:crypto";
import { cp, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { pack } from "./pack-model.mjs";
await mkdir("public/ort", { recursive: true });
await mkdir("public/mediapipe", { recursive: true });
await mkdir("public/models", { recursive: true });
for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"]) await cp(`node_modules/onnxruntime-web/dist/${f}`, `public/ort/${f}`);
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_module_internal.js", "vision_wasm_module_internal.wasm"]) await cp(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `public/mediapipe/${f}`);
const G = "https://storage.googleapis.com/mediapipe-models";
const sums = { "isnet-1.onnx": "2eb4b5dda7ec41c617e59706e5aafa1f978c9a5f983d2518d9f0ae4d6eb04f20" };
const models = {
  "pose_landmarker_lite.task": `${G}/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task`,
  "efficientnet_lite0.tflite": `${G}/image_classifier/efficientnet_lite0/float32/latest/efficientnet_lite0.tflite`,
  "selfie_multiclass.tflite": `${G}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`,
  "u2netp.onnx": "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx",
  // ISNet by Xuebin Qin and others, packed by IMG.LY, MIT licence. The packed copy carries a number because browsers keep it for a year.
  "isnet-1.onnx": "https://huggingface.co/imgly/isnet-general-onnx/resolve/440dea96dd4a3b06bbbf5abec3e26569dd7ec49f/onnx/model_fp16.onnx",
};
for (const [name, url] of Object.entries(models)) {
  if (await stat(`public/models/${name === "isnet-1.onnx" ? "isnet-2.bin" : name}`).catch(() => null)) continue;
  console.log("Downloading", name);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  const data = Buffer.from(await r.arrayBuffer());
  if (sums[name] && createHash("sha256").update(data).digest("hex") !== sums[name]) throw new Error(`${name}: the file is not the expected one`);
  await writeFile(`public/models/${name}`, data);
  // Visitors get a packed copy of half the size. The full file is only needed to make it.
  if (name === "isnet-1.onnx") { pack(`public/models/${name}`, "public/models/isnet-2.bin"); await rm(`public/models/${name}`); }
}
