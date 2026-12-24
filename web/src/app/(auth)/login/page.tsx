import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/server/auth";
export const metadata = { title: "Log in" };
export default async function Page() { if (await currentUser()) redirect("/"); return <AuthForm kind="login" />; }
