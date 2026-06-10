import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Nothing special is required for this demo. Route Handlers run on the
  // Node.js runtime by default, which is exactly what we want so we can use
  // the built-in `node:crypto` module for SHA-256 hashing on the server.
  reactStrictMode: true,
};

export default nextConfig;
