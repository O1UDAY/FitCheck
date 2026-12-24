// Puts the browser runtimes and vision models in public/ so nothing loads from a third party.
import { cp, mkdir, stat, writeFile } from "node:fs/promises";
await mkdir("public/ort", { recursive: true });
await mkdir("public/mediapipe", { recursive: true });
await mkdir("public/models", { recursive: true });
for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) await cp(`node_modules/onnxruntime-web/dist/${f}`, `public/ort/${f}`);
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_module_internal.js", "vision_wasm_module_internal.wasm"]) await cp(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `public/mediapipe/${f}`);
const G = "https://storage.googleapis.com/mediapipe-models";
const models = {
  "pose_landmarker_lite.task": `${G}/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task`,
  "efficientnet_lite0.tflite": `${G}/image_classifier/efficientnet_lite0/float32/latest/efficientnet_lite0.tflite`,
  "selfie_multiclass.tflite": `${G}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`,
  "u2netp.onnx": "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx",
};
for (const [name, url] of Object.entries(models)) {
  if (await stat(`public/models/${name}`).catch(() => null)) continue;
  console.log("Downloading", name);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  await writeFile(`public/models/${name}`, Buffer.from(await r.arrayBuffer()));
}
