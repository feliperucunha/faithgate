import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Pin the tracing root to this project so an unrelated lockfile higher up the
  // filesystem does not get picked as the workspace root.
  outputFileTracingRoot: path.resolve(process.cwd()),
  experimental: {
    // Server Actions handle every mutation in this app; allow generous body size
    // for long-form notes and community reflections.
    serverActions: { bodySizeLimit: "1mb" },
  },
};

export default nextConfig;
