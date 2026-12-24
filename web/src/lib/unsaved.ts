"use client";
import { useEffect } from "react";
const ASK = "Leave this page? Your changes are not saved yet.";
const open = new Set<object>();
/** True when nothing is unsaved, or when the user agrees to lose it. Call it before moving to another page from code. */
export const mayLeave = () => !open.size || confirm(ASK);
/** While `dirty`, asks before a link, a reload or closing the tab throws the work away. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return; const me = {}; open.add(me);
    const close = (e: BeforeUnloadEvent) => e.preventDefault();
    // Runs before the router sees the click, so the page only changes after a yes.
    const click = (e: MouseEvent) => { const a = (e.target as Element).closest?.("a"); if (!a?.href || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download") || a.getAttribute("href")!.startsWith("#")) return; if (!confirm(ASK)) { e.preventDefault(); e.stopPropagation(); } else removeEventListener("beforeunload", close); };
    addEventListener("beforeunload", close); document.addEventListener("click", click, true);
    return () => { open.delete(me); removeEventListener("beforeunload", close); document.removeEventListener("click", click, true); };
  }, [dirty]);
}
