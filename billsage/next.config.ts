import type { NextConfig } from "next";

/**
 * BillSage is a static export served by Cloudflare Pages. All server work happens in
 * Pages Functions under /functions (Workers runtime), so no Next.js server is needed.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
