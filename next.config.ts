import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Preserve the repository-managed engineering instructions.
  agentRules: false,
  async headers() {
    return [{ source: "/auth-check", headers: [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ] }];
  },
};

export default nextConfig;
