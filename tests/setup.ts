import { vi } from "vitest";

// Next.js enforces this marker at build time. Tests run in a Node-only environment.
vi.mock("server-only", () => ({}));
