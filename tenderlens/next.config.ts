import type { NextConfig } from "next";

/** TenderLens is a static export served by Cloudflare Pages. All server work lives in Pages Functions (/functions). */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};
export default nextConfig;
