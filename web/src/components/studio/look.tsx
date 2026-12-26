"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/client";
import type { Item } from "@/lib/items";
import type { Person, Place } from "@/lib/studio/draw";
import { dress, inOrder, isReady, loadMan, loadPhoto, MAN_ID, type Saves, type StudioPhoto } from "@/lib/studio/wear";
const KEY = "studio-person", EVENT = "studio-person-change";
export const chosenPerson = () => { try { return localStorage.getItem(KEY) || MAN_ID; } catch { return MAN_ID; } };
export const choosePerson = (id: string) => { try { localStorage.setItem(KEY, id); } catch { /* the choice lasts until the page closes */ } dispatchEvent(new Event(EVENT)); };
/** Who wears the clothes, and where each garment was put on them. */
export function useStudio(first?: string | null, small = false) {
  const photos = useApi<{ photos: StudioPhoto[] }>("photos"), saves = useApi<{ places: Saves }>("studio"), [id, setId] = useState(() => first ?? chosenPerson()), [made, setMade] = useState<{ id: string; person: Person } | null>(null), [error, setError] = useState("");
  useEffect(() => { if (first) return; const f = () => setId(chosenPerson()); addEventListener(EVENT, f); return () => removeEventListener(EVENT, f); }, [first]);
  const own = photos.data?.photos.find(p => p.id === id), who = own?.studio ? id : MAN_ID, known = id === MAN_ID || !!photos.data || !!photos.error;
  useEffect(() => { if (!known) return; let on = true; (who === MAN_ID ? loadMan(small) : loadPhoto(own!)).then(person => { if (on) { setMade({ id: who, person }); setError(""); } }).catch(() => { if (on) setError("The photo could not be loaded. Check the connection and open this page again."); }); return () => { on = false; }; }, [known, who, own, small]);
  const placeOf = useCallback((item: string): Place | undefined => saves.data?.places.find(p => p.item_id === item && p.person === who)?.data, [saves.data, who]);
  return { photos: photos.data?.photos ?? [], reload: photos.mutate, saves, who, person: made?.id === who ? made.person : null, error, placeOf, choose: useCallback((p: string) => { setId(p); choosePerson(p); }, []), ready: !!made && (!!saves.data || !!saves.error) };
}
/** The outfit on the photo. Drawing waits for the last change, so dragging stays quick. */
export function Look({ who, person, list, className = "", onDrawn, name, alone }: { who: string; person: Person; list: { item: Item; place?: Place }[]; className?: string; onDrawn?: (c: HTMLCanvasElement) => void; name: string; /** The part of the picture to show, without the studio behind it. */ alone?: [number, number, number, number] }) {
  const ref = useRef<HTMLCanvasElement>(null), [state, setState] = useState<"wait" | "done" | "bad">("wait"), key = who + person.w + JSON.stringify(list.map(l => [l.item.id, l.item.cutout_file, l.item.studio, l.item.subcategory, l.item.fit, l.place])), seen = useRef(onDrawn); useEffect(() => { seen.current = onDrawn; });
  useEffect(() => { let on = true; const id = requestAnimationFrame(() => dress(who, person, list, !!alone).then(c => { if (!on || !ref.current) return; const g = ref.current.getContext("2d")!; g.clearRect(0, 0, ref.current.width, ref.current.height); g.drawImage(c, -(alone?.[0] ?? 0) * c.width, -(alone?.[1] ?? 0) * c.height); setState("done"); seen.current?.(c); }).catch(() => on && setState("bad"))); return () => { on = false; cancelAnimationFrame(id); }; /* the key stands for everything that changes the picture */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div className={alone ? className : `ps-look ${className}`} data-testid="look" data-state={state} role="img" aria-label={name}><canvas ref={ref} width={Math.round(person.w * (alone?.[2] ?? 1))} height={Math.round(person.h * (alone?.[3] ?? 1))} />{state === "bad" && <p role="alert" className="note">A garment picture could not be loaded. Check the connection and try again.</p>}</div>;
}
/** A small look for lists and other pages. Null when a piece has no points yet, so the page can show the clothes laid flat. */
export const allReady = (items: Item[]) => { const on = items.filter(i => ["tops", "bottoms", "footwear"].includes(i.category)); return on.length > 0 && on.every(isReady); };
const FRAME: [number, number, number, number] = [0.222, 0.02, 0.59, 0.962];
export function SmallLook({ items, className }: { items: Item[]; className?: string }) { const s = useStudio(MAN_ID, true); return s.person && s.ready ? <Look who={s.who} person={s.person} alone={FRAME} list={inOrder(items.filter(isReady)).map(item => ({ item, place: s.placeOf(item.id) }))} className={`relative dressed photo ps-small ${className ?? ""}`} name={`Person wearing ${items.map(i => i.name).join(", ")}`} /> : <div className={`relative dressed ps-small ${className ?? ""}`} role="status" aria-label="Loading the outfit" />; }
