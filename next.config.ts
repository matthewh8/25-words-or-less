import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/deal": ["./data/words/word-bank.json"],
  },
};

export default nextConfig;
