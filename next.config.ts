import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@via-mx/shared"],
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@modelcontextprotocol/sdk"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
