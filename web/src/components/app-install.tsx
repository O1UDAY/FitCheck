"use client";
import { useEffect } from "react";
import { install, startApp, stopOffer, useAppState } from "@/lib/install";
import { Mark } from "./mark";
const ShareIcon = () => <svg viewBox="0 0 24 24" className="inline size-5 align-[-4px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M7 11H5.5v9.5h13V11H17" /></svg>;
/** How to put the site on this device, in the words that device uses. */
export function InstallSteps() {
  const { app, phone, ask } = useAppState();
  if (app) return <p>You are using the installed app.</p>;
  if (ask) return <button className="btn justify-self-start" onClick={() => install()}>Install FitCheck</button>;
  if (phone === "iphone") return <ol className="list-decimal pl-5 grid gap-1"><li>Open this page in Safari and press Share <ShareIcon />.</li><li>Choose “Add to Home Screen”. You may need to scroll down.</li><li>Press Add, open FitCheck from your Home Screen and log in once more.</li></ol>;
  if (phone === "android") return <ol className="list-decimal pl-5 grid gap-1"><li>Open this page in Chrome and press the menu with three dots.</li><li>Choose “Add to Home screen”, then “Install”.</li></ol>;
  return <p>Open this site on your phone. On iPhone use Safari, press Share and choose “Add to Home Screen”. On Android use Chrome, open its menu and choose “Add to Home screen”.</p>;
}
/** Sits on every page, so the browser's offer to install is caught even on the login page. */
export function AppStart() { useEffect(() => startApp(), []); return null; }
/** Says when a saved copy is on screen, and offers the install once on phones. */
export function AppBar() {
  const { app, phone, saved, offer } = useAppState();
  return <>
    {saved && <p role="status" className="px-[clamp(16px,3.4vw,52px)] py-2.5 bg-[var(--ink)] text-[var(--bg)] text-[15px]">No connection. This is your saved copy, and changes cannot be saved until you are back online.</p>}
    {offer && !app && !saved && phone !== "other" && <section aria-label="Install the app" className="mx-[clamp(16px,3.4vw,52px)] mb-2 panel !p-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 items-start"><Mark className="h-8 w-auto text-[var(--accent)]" /><div className="grid gap-3"><p className="font-semibold">Keep FitCheck on your Home Screen</p><InstallSteps /><button className="lnk justify-self-start" onClick={stopOffer}>Not now</button></div></section>}
  </>;
}
