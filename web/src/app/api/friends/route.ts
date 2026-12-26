import { authed } from "@/lib/server/http";
import { listFriends, listIdeas } from "@/lib/server/friends";
export const GET = authed(async ({ user }) => { const [friends, ideas] = await Promise.all([listFriends(user.id), listIdeas(user.id)]); return { friends, ideas }; });
