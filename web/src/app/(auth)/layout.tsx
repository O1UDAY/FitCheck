import { Dressed } from "@/components/dressed";
import { blank } from "@/lib/collage";
/** Ordinary clothes laid out as an outfit, the way the site shows yours. */
const LOOK = ([["tops", "Coat", "#a98458"], ["tops", "Sweater", "#e6e0d2"], ["bottoms", "Trousers", "#33363d"], ["footwear", "Boots", "#5a3825"]] as const).map(([category, type, hex]) => blank({ category, type, hex }));
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]"><div className="hidden lg:flex items-end justify-center overflow-hidden bg-[var(--panel)] relative" aria-hidden="true"><p className="absolute inset-x-0 top-[5vh] text-center leading-[.8]" style={{ fontFamily: "var(--disp)", fontWeight: 600, letterSpacing: "-.07em", fontSize: "clamp(150px,23vw,420px)" }}>Toile</p><Dressed items={LOOK} className="login-look" /></div><div className="grid content-center px-[clamp(20px,5vw,64px)] py-14"><p className="font-[family-name:var(--disp)] text-[30px] mb-10">Toile</p>{children}</div></main>;
}
