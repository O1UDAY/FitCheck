import { PreparePage } from "@/components/studio/prepare";
export const metadata = { title: "Fix a cutout" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <PreparePage id={(await params).id} />; }
