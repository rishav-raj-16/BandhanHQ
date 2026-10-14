import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ resolve: vi.fn(), cookie: vi.fn(), redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("../../src/server/identity/config", () => ({ sessionCookieName: () => "organizer" }));
vi.mock("../../src/server/identity/service", () => ({ resolveOrganizer: mocks.resolve }));
vi.mock("../../src/components/auth/auth-shell", () => ({ AuthShell: () => null }));
vi.mock("../../src/components/auth/login-form", () => ({ LoginForm: () => null }));
vi.mock("../../src/components/auth/signup-form", () => ({ SignupForm: () => null }));

import LoginPage from "../../src/app/signin/page";
import SignupPage from "../../src/app/signup/page";
import LegacyLoginPage from "../../src/app/login/page";

it("keeps old login links working through the canonical sign-in route", () => {
  mocks.redirect.mockReset().mockImplementation(() => { throw new Error("redirect"); });
  expect(() => LegacyLoginPage()).toThrow("redirect");
  expect(mocks.redirect).toHaveBeenCalledWith("/signin");
});

describe.each([["login", LoginPage], ["signup", SignupPage]] as const)("%s session navigation", (_, page) => {
  beforeEach(() => {
    vi.stubGlobal("React", React);
    mocks.cookie.mockReset();
    mocks.resolve.mockReset();
    mocks.redirect.mockReset().mockImplementation(() => { throw new Error("redirect"); });
  });

  it("redirects only after validating the session", async () => {
    mocks.cookie.mockReturnValue({ value: "session-token" });
    mocks.resolve.mockResolvedValue({ id: "user", name: "Palak" });
    await expect(page()).rejects.toThrow("redirect");
    expect(mocks.resolve).toHaveBeenCalledWith("session-token");
    expect(mocks.redirect).toHaveBeenCalledWith("/auth-check");
  });

  it.each([undefined, { value: "expired-or-revoked-token" }])("shows the form without a valid session: %s", async (cookie) => {
    mocks.cookie.mockReturnValue(cookie);
    mocks.resolve.mockResolvedValue(null);
    expect(await page()).toBeTruthy();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("does not treat database failure as a valid or anonymous session", async () => {
    mocks.cookie.mockReturnValue({ value: "session-token" });
    mocks.resolve.mockRejectedValue(new Error("unavailable"));
    await expect(page()).rejects.toThrow("unavailable");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
