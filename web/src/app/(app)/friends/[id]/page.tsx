import { StyleFriend } from "@/components/friends";
export const metadata = { title: "Style a friend" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <StyleFriend id={(await params).id} />; }
