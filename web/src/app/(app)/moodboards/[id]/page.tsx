import { Moodboard } from "@/components/moodboards";
export const metadata = { title: "Moodboard" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Moodboard id={(await params).id} />; }
