import "server-only";
import { z } from "zod";
const pt = z.tuple([z.number(), z.number(), z.number()]);
export const photoMeta = z.object({ view: z.enum(["front", "side", "back"]), pose: z.record(z.string().max(30), pt).nullable(), warnings: z.array(z.string().max(200)).max(12) }).partial();
