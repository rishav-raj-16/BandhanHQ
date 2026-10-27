import type { NextConfig } from "next";
import { developmentOrigins } from "./src/server/development-origins";

const nextConfig: NextConfig = {
  // Preserve the repository-managed engineering instructions.
  agentRules: false,
  // Allow the explicitly configured phone-preview host to load dev scripts/HMR.
  allowedDevOrigins: developmentOrigins(process.env).map(origin => new URL(origin).hostname),
  // Keep a test-database preview independent of the developer's running app.
  distDir: process.env.BANDHANHQ_ENV === "test" ? ".next-test" : ".next",
  async headers() {
    return ["/guests", "/invitations", "/invitation", "/i/:token", "/join", "/auth-check", "/create-wedding", "/workspace", "/dashboard", "/dashboard/celebration-preview", "/settings/team", "/events", "/live-streams", "/tasks", "/dashboard/design-preview"].map(source => ({ source, headers: [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ] }));
  },
};

export default nextConfig;
