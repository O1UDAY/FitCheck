// Writes one version mark for all 3D files, so browsers may keep them for a year and still get new ones after a change. Run from web/ after any change in public/body.
import { createHash } from "node:crypto"; import fs from "node:fs";
const D = "public/body/", m = JSON.parse(fs.readFileSync(D + "manifest.json")), h = createHash("sha1"); for (const f of fs.readdirSync(D).sort()) if (f !== "manifest.json") h.update(f).update(fs.readFileSync(D + f)); m.v = h.digest("hex").slice(0, 10); fs.writeFileSync(D + "manifest.json", JSON.stringify(m)); console.log(m.v);
