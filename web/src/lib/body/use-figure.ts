"use client";
import { useEffect, useState } from "react";
import type { Figure, Layers } from "@/components/three/person";
import type { Item } from "../items";
import { choose, chosen, parts } from "./chosen";
import { layersFor, readPhoto, type SavedPhoto } from "./cut";
import type { Who } from "./load";
import { wear } from "./wear";
/** The person who wears the clothes: the man or woman picked on this device, or the user's own photo. */
export function useFigure(worn: Item[], photo: SavedPhoto | null = null, failed?: (e: Error) => void) {
  const [me, setMe] = useState(chosen), [read, setRead] = useState<{ of: SavedPhoto; parts: Awaited<ReturnType<typeof readPhoto>> } | null>(null), ready = !!photo && read?.of === photo;
  useEffect(() => { if (!photo) return; let on = true; readPhoto(photo).then(parts => on && setRead({ of: photo, parts }), e => on && failed?.(e as Error)); return () => { on = false; }; /* only another photo is read again */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo]);
  const w = wear(worn, me.who, !!photo), layers: Layers | null = photo && ready && read ? layersFor(read.parts, worn) : null;
  const figure: Figure | null = photo && !layers ? null : { ...parts(me), clothes: w.clothes, extras: w.extras, photo: layers };
  return { figure, who: me.who, setWho: (who: Who) => { const n = { ...me, who }; choose(n); setMe(n); }, busy: photo && !ready ? "Reading your photo" : "" };
}
