import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/server/auth";
export const metadata = { title: "Create account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ invite?: string }> }) { const join = String((await searchParams).invite ?? ""); if (await currentUser()) redirect(join ? `/friends/join?token=${encodeURIComponent(join)}` : "/"); return <AuthForm kind="signup" join={join} />; }
