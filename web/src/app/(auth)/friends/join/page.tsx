import { Join } from "@/components/friends";
import { currentUser } from "@/lib/server/auth";
export const metadata = { title: "Invitation" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <Join token={String((await searchParams).token ?? "")} known={!!(await currentUser())} />; }
