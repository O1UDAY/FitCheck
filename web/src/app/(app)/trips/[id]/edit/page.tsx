import { TripForm } from "@/components/trip-form";
export const metadata = { title: "Edit trip" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <TripForm id={(await params).id} />; }
