import { Suspense } from "react";
import { Advice } from "@/components/advice";
export const metadata = { title: "Style advice" };
export default function Page() { return <Suspense><Advice /></Suspense>; }
