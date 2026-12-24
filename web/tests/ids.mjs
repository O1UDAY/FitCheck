// Prints sample item ids for the screenshot account: node tests/ids.mjs <state.json> name...
import { readFileSync } from "node:fs";
const [f, ...n] = process.argv.slice(2), c = JSON.parse(readFileSync(f)).cookies.map(c => `${c.name}=${c.value}`).join("; ");
const { items } = await (await fetch((process.env.BASE || "http://localhost:3000") + "/api/items", { headers: { cookie: c } })).json();
console.log(n.map(k => items.find(i => i.sample_key === k)?.id).join(","));
