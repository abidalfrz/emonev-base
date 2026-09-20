import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const backendApiBaseUrl = process.env.BACKEND_API_BASE_URL;
    if (!backendApiBaseUrl) return [];
    return [{ source: "/api/v1/:path*", destination: `${backendApiBaseUrl}/api/v1/:path*` }];
  },
  experimental: { authInterrupts: true },
};

export default nextConfig;
