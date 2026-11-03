import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // The gateway allows AI inference for 120s; preserve that response through
    // same-origin /api rewrites instead of Next's default 30s proxy cutoff.
    proxyTimeout: 130_000,
    // AI uploads accept 20 MiB, plus multipart headers/boundaries.
    proxyClientMaxBodySize: '21mb',
  },
  async rewrites() {
    const gatewayUrl = (process.env.API_GATEWAY_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

    return [
      {
        source: "/api/:path*",
        destination: `${gatewayUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
