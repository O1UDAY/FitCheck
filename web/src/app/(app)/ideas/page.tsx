import { Suspense } from "react";
import { Ideas } from "@/components/ideas";
export const metadata = { title: "Ideas" };
export default function Page() { return <Suspense><Ideas /></Suspense>; }
