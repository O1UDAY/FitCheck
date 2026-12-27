import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "sharp", "highs"],
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // On Render, the network in front of the site compresses pages. Doing it here as well would only slow a small server down.
  compress: !process.env.RENDER,
  devIndicators: false,
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  // Addresses from before the site was simplified.
  async redirects() { return [["/fitting", "/builder"], ["/closet", "/dress"], ["/style", "/dress"], ["/outfits", "/lookbooks"]].map(([source, destination]) => ({ source, destination, permanent: false })); },
  async headers() {
    // Kept for a day, then shown at once while a newer copy is fetched. The tools must match the installed version, so they are only kept for the day.
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }, { source: "/garments/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }] }, { source: "/:tool(models|ort|mediapipe)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] }, { source: "/models/isnet-2.bin", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }, {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        // The rules for scripts are in src/proxy.ts, because they change with every visit.
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;
