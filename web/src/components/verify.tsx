"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
export function VerifyEmail({ token }: { token: string }) {
  const [s, set] = useState({ ok: false, text: "" });
  return <div className="grid gap-5 justify-items-start"><h1>{s.ok ? "Email confirmed" : "Confirm your email"}</h1>{s.text && <p className="err" role="alert">{s.text}</p>}{s.ok ? <Link className="btn" href="/">Open your wardrobe</Link> : <button className="btn" onClick={() => api("auth/verify", "POST", { token }).then(() => set({ ok: true, text: "" }), e => set({ ok: false, text: e.message }))}>Confirm this address</button>}</div>;
}
