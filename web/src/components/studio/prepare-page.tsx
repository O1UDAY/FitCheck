"use client";
import { useRouter } from "next/navigation";
import { Prepare } from "./prepare";
export function PreparePage({ id }: { id: string }) { const router = useRouter(); return <div className="page !pt-5"><Prepare id={id} onClose={() => router.push(`/wardrobe/${id}`)} /></div>; }
