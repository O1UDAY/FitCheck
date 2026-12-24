import { ItemPage } from "@/components/item-page";
export const metadata = { title: "Piece" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <ItemPage id={(await params).id} />; }
