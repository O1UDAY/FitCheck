"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { report } from "@/lib/report";
import { Go } from "./go";
import { AppBar } from "./app-install";
import { Mark } from "./mark";
export const NAV: [string, string][] = [["/", "Planner"], ["/wardrobe", "Personal wardrobe"], ["/dress", "Dress me"], ["/ideas", "Ideas"], ["/builder", "Outfit builder"], ["/trips", "Packing"], ["/stats", "Stats"], ["/friends", "Friends"], ["/account", "Account"]];
const MAIN = ["/", "/wardrobe", "/dress", "/trips"], INSIDE = ["/lookbooks", "/wishlist", "/moodboards"];
export function Shell({ children }: { children: React.ReactNode }) {
  const at = usePathname(), [more, setMore] = useState(false), on = (h: string) => (h === "/" ? at === "/" : at.startsWith(h) || (h === "/wardrobe" && INSIDE.some(i => at.startsWith(i)))), cur = (h: string) => (on(h) ? { "aria-current": "page" as const } : {});
  useEffect(() => { document.body.classList.add("in"); return () => document.body.classList.remove("in"); }, []);
  useEffect(() => { const e = (x: ErrorEvent) => report(x.message), p = (x: PromiseRejectionEvent) => report(x.reason instanceof Error ? x.reason.message : String(x.reason)); addEventListener("error", e); addEventListener("unhandledrejection", p); return () => { removeEventListener("error", e); removeEventListener("unhandledrejection", p); }; }, []);
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:p-4 focus:bg-[var(--ink)] focus:text-[var(--bg)]">Skip to content</a>
    <header className="flex items-center justify-between gap-8 px-[clamp(16px,3.4vw,52px)] pt-4 pb-3"><Go href="/" className="inline-flex items-center gap-2.5 font-[family-name:var(--disp)] text-[27px] leading-none" style={{ fontWeight: "var(--dw)", fontStretch: "var(--ds)" }}><Mark className="h-[30px] w-auto shrink-0 text-[var(--accent)]" />FitCheck</Go>
      <nav aria-label="Main" className="nav hidden min-[1101px]:flex gap-6">{NAV.map(([h, n]) => <Go key={h} href={h} {...cur(h)}>{n}</Go>)}</nav></header>
    <AppBar />
    <main id="main">{children}</main>
    <nav aria-label="Main" className="min-[1101px]:hidden fixed inset-x-0 bottom-0 z-40 bg-[var(--panel)] border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]">
      {more && <div className="grid grid-cols-2 border-b border-[var(--line)] p-2">{NAV.filter(([h]) => !MAIN.includes(h)).map(([h, n]) => <Go key={h} href={h} onClick={() => setMore(false)} className="p-3 min-h-12" {...cur(h)}>{n}</Go>)}</div>}
      <div className="nav flex justify-around">{NAV.filter(([h]) => MAIN.includes(h)).map(([h, n]) => <Go key={h} href={h} onClick={() => setMore(false)} className="!py-4 !text-[14.5px]" {...cur(h)}>{h === "/wardrobe" ? "Wardrobe" : n}</Go>)}<button className="py-4 text-[14.5px] text-[var(--mid)]" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</button></div>
    </nav></>;
}
