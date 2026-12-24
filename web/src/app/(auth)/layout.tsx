import { imageSet } from "@/components/auth-art";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]"><div className="hidden lg:flex items-end justify-center overflow-hidden bg-[var(--panel)]" aria-hidden="true"><div className="relative h-[92vh] aspect-[700/1740]">{imageSet.map(([n, l, t, w]) => <img key={n} src={`/garments/${n}.webp`} alt="" className="absolute" style={{ left: `${l}%`, top: `${t}%`, width: `${w}%` }} />)}</div></div><div className="grid content-center px-[clamp(20px,5vw,64px)] py-14"><p className="font-[family-name:var(--disp)] text-[30px] mb-10">Toile</p>{children}</div></main>;
}
