import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";
    return [{ source: "/api/v1/:path*", destination: apiBaseUrl + "/api/v1/:path*" }];
  },
  experimental: {
    authInterrupts: true,
  },
};

export default nextConfig;
