import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["node:sqlite"],
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    "/api/**": ["./data/baseline_campusfest_2025.json"],
  },
};

export default nextConfig;
