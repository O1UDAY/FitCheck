"use client";
import { useEffect } from "react";
import { report } from "@/lib/report";
export default function Failed({ error, reset }: { error: Error; reset: () => void }) { useEffect(() => report(error.message), [error]); return <main className="page grid gap-4 justify-items-start"><h1>This page stopped working</h1><p>Your clothes and outfits are safe. Try loading it again.</p><button className="btn" onClick={reset}>Try again</button></main>; }
