import { Suspense } from "react";
import { Lookbooks } from "@/components/lookbooks";
export const metadata = { title: "Lookbooks" };
export default function Page() { return <Suspense><Lookbooks /></Suspense>; }
