import { TripPage } from "@/components/trip";
export const metadata = { title: "Trip" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <TripPage id={(await params).id} />; }
