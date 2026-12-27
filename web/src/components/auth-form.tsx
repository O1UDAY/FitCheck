"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
type F = { name: string; label: string; type: string; hint?: string; auto: string; min?: number };
const EMAIL: F = { name: "email", label: "Email", type: "email", auto: "email" }, NEW: F = { name: "password", label: "Password", type: "password", hint: "At least 10 characters", auto: "new-password", min: 10 };
export function AuthForm({ kind, token, join = "" }: { kind: "login" | "signup" | "forgot" | "reset"; token?: string; /** An invitation to come back to after logging in. */ join?: string }) {
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const K = { login: { title: "Welcome back", go: "Log in", fields: [EMAIL, { ...NEW, hint: undefined, min: undefined, auto: "current-password" }] }, signup: { title: "Open your wardrobe", go: "Create account", fields: [{ name: "name", label: "Name", type: "text", auto: "name" }, EMAIL, NEW] }, forgot: { title: "Forgot your password", go: "Get a reset link", fields: [EMAIL] }, reset: { title: "Choose a new password", go: "Save password", fields: [{ ...NEW, label: "New password" }] } }[kind] as { title: string; go: string; fields: F[] };
  const invite = join ? `?invite=${encodeURIComponent(join)}` : "";
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const d = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (kind === "forgot") { const r = await api<{ mailConfigured: boolean }>("auth/reset", "POST", d); setDone(r.mailConfigured ? "If that address has an account, a link is on its way to it. It can take a minute, so look in the spam folder too. It works for one hour." : "This site cannot send email yet, so no message was sent. Ask the person who shared the site with you for your reset link. It works for one hour."); }
      else if (kind === "reset") { await api("auth/reset", "PUT", { ...d, token }); setDone("Your password is changed and other devices are logged out."); }
      else { await api(`auth/${kind}`, "POST", d); location.href = join ? `/friends/join?token=${encodeURIComponent(join)}` : "/"; return; }
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };
  return <div className="max-w-[420px] w-full"><h1 className="mb-7">{K.title}</h1>
    {done ? <div className="grid gap-5 justify-items-start" role="status"><p>{done}</p><Link className="btn" href="/login">Go to log in</Link></div> :
      <form onSubmit={submit} className="grid gap-5">{K.fields.map(f => <label key={f.name} className="field">{f.label}<input suppressHydrationWarning name={f.name} type={f.type} autoComplete={f.auto} required={f.name !== "name"} minLength={f.min} />{f.hint && <small>{f.hint}</small>}</label>)}
        {err && <p className="err" role="alert">{err}</p>}<button className="btn mt-1" disabled={busy}>{busy ? "One moment" : K.go}</button></form>}
    <p className="mt-8 flex flex-wrap gap-x-6">{kind !== "login" && !done && <Link className="lnk" href={`/login${invite}`}>Log in instead</Link>}{kind === "login" && <><Link className="lnk" href={`/signup${invite}`}>Create an account</Link><Link className="lnk" href="/forgot">Forgot password</Link></>}</p></div>;
}
