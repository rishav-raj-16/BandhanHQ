import React from "react";
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ context: vi.fn(), redirect: vi.fn(), cookie: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("../../src/server/identity/config", () => ({ sessionCookieName: () => "organizer" }));
vi.mock("../../src/server/wedding/service", () => ({ getWeddingContext: mocks.context }));
vi.mock("../../src/components/auth/session-check", () => ({ SessionCheck: () => null }));
vi.mock("../../src/app/create-wedding/actions", () => ({ submitWedding: vi.fn() }));
import WelcomePage from "../../src/app/auth-check/page";
import CreatePage from "../../src/app/create-wedding/page";
import WorkspacePage from "../../src/app/workspace/page";
import DashboardPage from "../../src/app/dashboard/page";

beforeEach(() => {
  vi.stubGlobal("React", React);
  mocks.context.mockReset(); mocks.cookie.mockReturnValue({ value: "verified-cookie" });
  mocks.redirect.mockReset().mockImplementation((path: string) => { throw new Error(path); });
});
it.each([WelcomePage, CreatePage, DashboardPage])("rejects unauthenticated protected page access", async page => {
  mocks.context.mockResolvedValue(null);
  await expect(page()).rejects.toThrow("/signin");
  expect(mocks.context).toHaveBeenCalledWith("verified-cookie");
});
it.each([WelcomePage, CreatePage])("redirects existing members past onboarding", async page => {
  mocks.context.mockResolvedValue({ user: { name: "Palak" }, workspace: { id: "saved" } });
  await expect(page()).rejects.toThrow("/dashboard");
});
it("routes users without membership from dashboard back to Welcome", async () => {
  mocks.context.mockResolvedValue({ user: { name: "Palak" }, workspace: null });
  await expect(DashboardPage()).rejects.toThrow("/auth-check");
});
it("renders setup without membership and dashboard with membership", async () => {
  mocks.context.mockResolvedValue({ user: { name: "Palak" }, workspace: null });
  expect((await CreatePage()).props.screen).toBe("setup");
  mocks.context.mockResolvedValue({ user: { name: "Palak" }, workspace: { id: "saved" } });
  expect((await DashboardPage()).props.screen).toBe("dashboard");
});

it("keeps old workspace links working through the protected dashboard destination", () => {
  expect(() => WorkspacePage()).toThrow("/dashboard");
  expect(mocks.context).not.toHaveBeenCalled();
});

it("fails closed when dashboard membership resolution is unavailable", async () => {
  mocks.context.mockRejectedValue(new Error("dependency unavailable"));
  await expect(DashboardPage()).rejects.toThrow("dependency unavailable");
  expect(mocks.redirect).not.toHaveBeenCalled();
});
it("propagates dependency failure instead of pretending the user has no wedding", async () => {
  mocks.context.mockRejectedValue(new Error("unavailable"));
  await expect(CreatePage()).rejects.toThrow("unavailable");
  expect(mocks.redirect).not.toHaveBeenCalled();
});
