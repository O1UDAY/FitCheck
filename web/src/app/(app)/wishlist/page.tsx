import { Suspense } from "react";
import { Wishlist } from "@/components/wishlist";
export const metadata = { title: "Wishlist" };
export default function Page() { return <Suspense><Wishlist /></Suspense>; }
