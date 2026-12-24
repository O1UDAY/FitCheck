import type { Who } from "./load";
export type Look = { skin: number; hair: number; shade: string };
type Chosen = { who: Who; look: Look };
const START: Chosen = { who: "man", look: { skin: 1, hair: 0, shade: "#17110e" } };
/** The person picked in the 3D studio, remembered on this device and used for every outfit picture. */
export function chosen(): Chosen { try { const v = JSON.parse(localStorage.getItem("figure") ?? "") as Chosen; return (v.who === "man" || v.who === "woman") && [0, 1, 2].includes(v.look.skin) && [0, 1].includes(v.look.hair) && /^#[\da-f]{6}$/.test(v.look.shade) ? v : START; } catch { return START; } }
export function choose(c: Chosen) { try { localStorage.setItem("figure", JSON.stringify(c)); } catch { /* private windows may refuse; the choice then lasts for this visit only */ } }
export const parts = ({ who, look }: Chosen) => ({ who, skin: `skin_${who}${look.skin ? look.skin + 1 : ""}`, hair: `hair_${who}${look.hair ? "2" : ""}`, hairColour: look.shade });
