import { VerifyEmail } from "@/components/verify";
export const metadata = { title: "Confirm email" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <VerifyEmail token={(await searchParams).token ?? ""} />; }
