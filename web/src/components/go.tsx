"use client";
import Link from "next/link";
import { type ComponentProps, useState } from "react";
/** A link that fetches its page as soon as someone reaches for it. Fetching every visible link at once kept a small server busy. */
export function Go(p: Omit<ComponentProps<typeof Link>, "prefetch">) { const [near, setNear] = useState(false), go = () => setNear(true); return <Link {...p} prefetch={near} onPointerEnter={go} onFocus={go} onTouchStart={go} />; }
