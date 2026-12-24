"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
export const NAV: [string, string][] = [["/", "Home"], ["/wardrobe", "Wardrobe"], ["/fitting", "Fitting room"], ["/closet", "3D closet"], ["/builder", "Outfit builder"], ["/lookbooks", "Lookbooks"], ["/style", "Style advice"], ["/trips", "Trips"], ["/account", "Account"]];
const MAIN = ["/", "/wardrobe", "/fitting", "/trips"];
export function Shell({ children }: { children: React.ReactNode }) {
  const at = usePathname(), [more, setMore] = useState(false), on = (h: string) => (h === "/" ? at === "/" : at.startsWith(h)), cur = (h: string) => (on(h) ? { "aria-current": "page" as const } : {});
  useEffect(() => { document.body.classList.add("in"); return () => document.body.classList.remove("in"); }, []);
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:p-4 focus:bg-[var(--ink)] focus:text-[var(--bg)]">Skip to content</a>
    <header className="flex items-center justify-between gap-8 px-[clamp(16px,3.4vw,52px)] pt-4 pb-3"><Link href="/" className="font-[family-name:var(--disp)] text-[27px] leading-none" style={{ fontWeight: "var(--dw)", fontStretch: "var(--ds)" }}>Toile</Link>
      <nav aria-label="Main" className="nav hidden min-[1101px]:flex gap-6">{NAV.map(([h, n]) => <Link key={h} href={h} {...cur(h)}>{n}</Link>)}</nav></header>
    <main id="main">{children}</main>
    <nav aria-label="Main" className="min-[1101px]:hidden fixed inset-x-0 bottom-0 z-40 bg-[var(--panel)] border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]">
      {more && <div className="grid grid-cols-2 border-b border-[var(--line)] p-2">{NAV.filter(([h]) => !MAIN.includes(h)).map(([h, n]) => <Link key={h} href={h} onClick={() => setMore(false)} className="p-3 min-h-12" {...cur(h)}>{n}</Link>)}</div>}
      <div className="nav flex justify-around">{NAV.filter(([h]) => MAIN.includes(h)).map(([h, n]) => <Link key={h} href={h} onClick={() => setMore(false)} className="!py-4 !text-[14.5px]" {...cur(h)}>{n}</Link>)}<button className="py-4 text-[14.5px] text-[var(--mid)]" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</button></div>
    </nav></>;
}
