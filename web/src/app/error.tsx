"use client";
export default function Failed({ reset }: { error: Error; reset: () => void }) { return <main className="page grid gap-4 justify-items-start"><h1>This page stopped working</h1><p>Your clothes and outfits are safe. Try loading it again.</p><button className="btn" onClick={reset}>Try again</button></main>; }
