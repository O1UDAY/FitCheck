import { useId } from "react";
import { MARK } from "@/lib/mark";
/** The logo without its name. It takes the colour of the text around it, and what is behind it shows through the check. */
export function Mark({ className = "" }: { className?: string }) {
  const id = useId();
  return <svg viewBox="3 9 94 74" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round"><mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff" /><path d={MARK.check} stroke="#000" strokeWidth="8" /></mask><g mask={`url(#${id})`}><path d={MARK.body} fill="currentColor" stroke="currentColor" strokeWidth="3" /></g><path d={MARK.hook} stroke="currentColor" strokeWidth="7" /></svg>;
}
