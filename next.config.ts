import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // El Excel de tallas admite hasta 2 MB; se deja margen para el multipart.
    serverActions: { bodySizeLimit: "3mb" },
  },
  cacheComponents: true,
  // El panel de demostración vivía en /admin; el panel real del personal es /panel.
  async redirects() {
    return [
      { source: "/admin", destination: "/panel", permanent: false },
      { source: "/admin/:ruta*", destination: "/panel/:ruta*", permanent: false },
    ];
  },
  partialPrefetching: true,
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
