import { endSession } from "@/lib/server/auth";
import { open } from "@/lib/server/http";
export const POST = open(async () => { await endSession(); });
