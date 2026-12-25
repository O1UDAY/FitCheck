import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sharedOutfit } from "@/lib/server/shares";
export const metadata: Metadata = { title: "A shared outfit", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, o = await sharedOutfit(token); if (!o) notFound(); const at = `/api/shared/${token}`;
  return <main className={`page grid gap-10 items-start ${o.cover_file ? "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : ""}`}>{o.cover_file && <img src={at} alt={`The outfit ${o.name}`} className="w-full max-h-[86dvh] object-contain" />}
    <div className="grid gap-6"><h1>{o.name}</h1><ul className="shop-grid">{o.items.map(i => <li key={i.id}><span className="tile shop-tile">{i.file ? <img src={`${at}?i=${i.id}`} alt="" /> : <span className="text-sm">No picture</span>}</span><span className="block mt-1.5 font-semibold leading-snug">{i.name}</span><span className="mid text-sm">{i.subcategory}</span></li>)}</ul></div></main>;
}
