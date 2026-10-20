import React, { useEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ effect: vi.fn(), set: vi.fn(), context: "checking", subscribe: vi.fn() }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), useEffect: mocks.effect, useState: () => ["checking", mocks.set], useContext: () => mocks.context }));
vi.mock("../../src/components/auth/session-notifications", () => ({ subscribeToLogout: mocks.subscribe }));
import { LandingAccountLink, LandingSessionProvider, LandingSignInLink } from "../../src/components/landing/session-links";

const fetchMock = vi.fn();
let cleanup: (() => void) | undefined;
let logout: () => void;
const listeners = new Map<string, () => void>();
function mount() {
  LandingSessionProvider({ children: null });
  cleanup = vi.mocked(useEffect).mock.calls[0][0]() as () => void;
}
function response(workspace: unknown) { return { ok: true, status: 200, json: async () => ({ data: { user: { id: "organizer" }, workspace } }) }; }
beforeEach(() => {
  vi.clearAllMocks(); fetchMock.mockReset(); listeners.clear(); mocks.context = "checking";
  vi.stubGlobal("React", React); vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { addEventListener: (event: string, callback: () => void) => listeners.set(event, callback), removeEventListener: (event: string) => listeners.delete(event) });
  mocks.subscribe.mockImplementation((callback: () => void) => { logout = callback; return vi.fn(); });
});
afterEach(() => { cleanup?.(); cleanup = undefined; vi.unstubAllGlobals(); });

it.each([
  ["checking", "/auth-check", "Continue"],
  ["anonymous", "/signup", "Start Your Wedding"],
  ["setup", "/auth-check", "Continue Setup"],
  ["dashboard", "/dashboard", "Open Dashboard"],
])("uses the correct public-page CTA for %s", (state, href, label) => {
  mocks.context = state;
  const link = LandingAccountLink({ className: "cta", arrow: false });
  expect(link.props.href).toBe(href); expect(link.props.children[0]).toBe(label);
  expect(LandingSignInLink({ className: "signin" }) !== null).toBe(state === "anonymous");
});
it.each([[null, "setup"], [{ id: "wedding" }, "dashboard"]])("uses server-resolved membership (%s)", async (workspace, expected) => {
  fetchMock.mockResolvedValue(response(workspace)); mount();
  await vi.waitFor(() => expect(mocks.set).toHaveBeenLastCalledWith(expected));
  expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/session", expect.objectContaining({ cache: "no-store", credentials: "same-origin" }));
});
it("updates after focus and logout, and ignores a stale successful response", async () => {
  let finish!: (value: unknown) => void;
  fetchMock.mockResolvedValueOnce(response({ id: "wedding" })).mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce({ status: 401 });
  mount(); await vi.waitFor(() => expect(mocks.set).toHaveBeenLastCalledWith("dashboard"));
  listeners.get("focus")!(); logout();
  await vi.waitFor(() => expect(mocks.set).toHaveBeenLastCalledWith("anonymous"));
  finish(response({ id: "old-wedding" })); await Promise.resolve();
  expect(mocks.set).toHaveBeenLastCalledWith("anonymous");
});
it.each(["offline", "server", "malformed"])("keeps public content available with a neutral CTA on %s failure", async kind => {
  if (kind === "offline") fetchMock.mockRejectedValue(Error("offline"));
  else fetchMock.mockResolvedValue(kind === "server" ? { ok: false, status: 503 } : response(undefined));
  mount(); await vi.waitFor(() => expect(mocks.set).toHaveBeenCalledWith("checking"));
  expect(mocks.set).not.toHaveBeenCalledWith("anonymous");
  expect(mocks.set).not.toHaveBeenCalledWith("setup");
});
it("ignores late responses and removes subscriptions when the page unmounts", async () => {
  let finish!: (value: unknown) => void;
  fetchMock.mockReturnValue(new Promise(resolve => { finish = resolve; })); mount();
  cleanup!(); cleanup = undefined;
  finish(response({ id: "wedding" })); await Promise.resolve();
  expect(mocks.set).not.toHaveBeenCalled(); expect(listeners.size).toBe(0);
});
