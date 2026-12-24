// Solves one packing model per message, in a process of its own. A crash in WebAssembly here cannot take the site or its database down.
import loader from "highs";
process.on("message", async ({ id, lp, seconds }) => {
  try {
    const highs = await loader(); // a fresh instance for each model, so results never depend on earlier ones
    const r = highs.solve(lp, { time_limit: seconds, random_seed: 7, threads: 1, mip_rel_gap: 0, mip_abs_gap: 1, output_flag: false });
    const v = {};
    for (const [k, c] of Object.entries(r.Columns ?? {})) if (c.Primal) v[k] = c.Primal;
    process.send({ id, status: r.Status, values: v });
  } catch (e) { process.send({ id, status: "Error", values: {}, error: String(e) }); }
});
