"use client";
import dynamic from "next/dynamic";
/** Loaded only on this page, so the 3D code never slows down the rest of the site. */
export const ClosetLazy = dynamic(() => import("./closet").then(m => m.Closet), { ssr: false, loading: () => <div className="page"><div className="sk h-[70dvh]" role="status" aria-label="Loading the closet" /></div> });
