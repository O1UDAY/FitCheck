import { AuthForm } from "@/components/auth-form";
export const metadata = { title: "New password" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <AuthForm kind="reset" token={(await searchParams).token ?? ""} />; }
