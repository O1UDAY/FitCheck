import { Suspense } from "react";
import { DressMe } from "@/components/dress-me";
export const metadata = { title: "Dress me" };
export default function Page() { return <Suspense><DressMe /></Suspense>; }
