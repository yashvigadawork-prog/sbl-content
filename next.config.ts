import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { '/**': ['./company.md', './icp.md'] },
};

export default nextConfig;
