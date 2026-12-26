import { PreparePage } from "@/components/studio/prepare-page";
export const metadata = { title: "Prepare a piece" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <PreparePage id={(await params).id} />; }
