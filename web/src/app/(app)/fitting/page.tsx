import { Suspense } from "react";
import { Fitting } from "@/components/fitting";
export const metadata = { title: "Fitting room" };
export default function Page() { return <Suspense><Fitting /></Suspense>; }
