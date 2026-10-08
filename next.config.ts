import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Preserve the repository-managed engineering instructions.
  agentRules: false,
};

export default nextConfig;
