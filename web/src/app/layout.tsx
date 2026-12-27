import type { Metadata, Viewport } from "next";
import { Albert_Sans, Archivo, Bricolage_Grotesque, Hanken_Grotesk, Krona_One, Libre_Caslon_Display, Tenor_Sans } from "next/font/google";
import { currentUser } from "@/lib/server/auth";
import { backOf } from "@/lib/look";
import { AppStart } from "@/components/app-install";
import { ToastHost } from "@/components/ui";
import "./globals.css";

// Next.js reads these calls at build time, so each one has to be written out in full.
const caslon = Libre_Caslon_Display({ subsets: ["latin"], display: "swap", preload: false, weight: "400", variable: "--f-caslon" });
const krona = Krona_One({ subsets: ["latin"], display: "swap", preload: false, weight: "400", variable: "--f-krona" });
const tenor = Tenor_Sans({ subsets: ["latin"], display: "swap", preload: false, weight: "400", variable: "--f-tenor" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], display: "swap", preload: false, variable: "--f-hanken" });
const albert = Albert_Sans({ subsets: ["latin"], display: "swap", preload: false, variable: "--f-albert" });
const brico = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", preload: false, axes: ["wdth"], variable: "--f-brico" });
const archivo = Archivo({ subsets: ["latin"], display: "swap", preload: false, axes: ["wdth"], variable: "--f-archivo" });
export const metadata: Metadata = { title: { default: "FitCheck", template: "%s | FitCheck" }, description: "Your wardrobe, a fitting room and a packing planner in one private place.", appleWebApp: { capable: true, title: "FitCheck" }, icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icons/mark.svg", type: "image/svg+xml" }], apple: "/icons/apple.png" } };
/** Phones colour their status bar with this, so the installed app has no odd strip on top. */
export async function generateViewport(): Promise<Viewport> { return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: backOf((await currentUser())?.theme) }; }
export const dynamic = "force-dynamic";
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="en" data-theme={user?.theme ?? "gallery"} className={[caslon, krona, tenor, hanken, albert, brico, archivo].map(f => f.variable).join(" ")}>
      <body>{children}<ToastHost /><AppStart /></body>
    </html>
  );
}
