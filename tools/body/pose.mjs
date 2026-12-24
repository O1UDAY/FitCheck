// Writes how the standing pose moves every bone, so convert.py can hang cloth on the figure as it stands. Run from web/: node ../tools/body/pose.mjs <out folder>
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const { skeleton } = await import(pathToFileURL(path.resolve("src/lib/body/load.ts")).href), m = JSON.parse(fs.readFileSync("public/body/manifest.json")), out = {};
for (const who of ["man", "woman"]) { const s = skeleton(m, who); s.update(); out[who] = s.bones.map((b, i) => { const e = b.matrixWorld.clone().multiply(s.boneInverses[i]).elements; return [0, 1, 2].map(r => [0, 1, 2, 3].map(c => e[c * 4 + r])); }); }
fs.writeFileSync(path.join(process.argv[2], "pose.json"), JSON.stringify(out)); console.log(out.man.length, "bones");
