// A stand-in for the paid try-on service, for tests only. It returns the photo it was given, and can fail or hang on request.
import http from "node:http";
const jobs = new Map(); let n = 0;
http.createServer((q, s) => {
  const send = (c, o) => { s.writeHead(c, { "Content-Type": "application/json" }); s.end(JSON.stringify(o)); };
  // The weather service, refusing one town the way it refuses a busy shared address. Every other town gets the real service.
  if (q.url.startsWith("/forecast")) { if (/latitude=15.59152/.test(q.url)) return send(429, { reason: "Daily API request limit exceeded." }); s.writeHead(307, { Location: "https://api.open-meteo.com/v1" + q.url }); return s.end(); }
  if (q.url === "/v1/run") { let b = ""; q.on("data", d => (b += d)); q.on("end", () => { const j = JSON.parse(b), id = "job" + ++n; jobs.set(id, j); send(200, { id }); }); return; }
  const j = jobs.get(q.url?.split("/").pop()); if (!j) return send(q.url === "/" ? 200 : 404, {});
  if (/Black heavy tee/.test(j.inputs.prompt)) return send(200, { status: "failed", error: { message: "The stub was asked to fail." } });
  if (/White heavy tee/.test(j.inputs.prompt)) return send(200, { status: "processing" });
  send(200, { status: "completed", output: [j.inputs.model_image] });
}).listen(3199);
