import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Escudos de equipos y logos de liga de Virtual Pro Network.
    remotePatterns: [{ protocol: "https", hostname: "media.virtualpronetwork.com" }],
  },
  experimental: {
    // El JSON de 10 partidos de EA puede superar el límite por defecto (1 MB).
    serverActions: { bodySizeLimit: "5mb" },
  },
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
