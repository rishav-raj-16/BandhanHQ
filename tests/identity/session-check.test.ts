import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ effect: vi.fn(), checked: vi.fn(), name: vi.fn(), subscribe: vi.fn(), notify: vi.fn() }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  let state = 0;
  return { ...actual, useEffect: mocks.effect, useState: (initial: unknown) => {
    const index = state++ % 4;
    return [initial, index === 0 ? mocks.checked : index === 3 ? mocks.name : vi.fn()];
  } };
});
vi.mock("../../src/components/auth/session-notifications", () => ({ subscribeToLogout: mocks.subscribe, notifyLogout: mocks.notify }));
import { SessionCheck } from "../../src/components/auth/session-check";

let onLogout: () => void;
let cleanup: () => void;
const replace = vi.fn();
const fetchMock = vi.fn();
const unsubscribe = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("React", React);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { location: { replace }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.subscribe.mockImplementation((listener: () => void) => { onLogout = listener; return unsubscribe; });
  fetchMock.mockReset();
});
afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

function mount() {
  SessionCheck();
  cleanup = mocks.effect.mock.calls[0][0]();
}

function session(name = "Palak") {
  return { ok: true, status: 200, json: async () => ({ data: { user: { id: name, name } } }) };
}

it("hides success and rechecks the server after another tab logs out", async () => {
  fetchMock.mockResolvedValueOnce(session()).mockResolvedValueOnce({ ok: false, status: 401 });
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  onLogout();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/signin"));
  expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/auth/session", { cache: "no-store", credentials: "same-origin" });
});

it("ignores an older successful response arriving after logout revalidation", async () => {
  let finishOld!: (value: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((resolve) => { finishOld = resolve; })).mockResolvedValueOnce({ ok: false, status: 401 });
  mount();
  onLogout();
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/signin"));
  finishOld({ ok: true, status: 200 });
  await Promise.resolve();
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
});

it("does not restore authenticated UI when revalidation fails", async () => {
  fetchMock.mockResolvedValueOnce(session()).mockRejectedValueOnce(new Error("offline"));
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  onLogout();
  await Promise.resolve();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  expect(replace).not.toHaveBeenCalled();
});

it("updates the welcome identity when history restores a page after switching accounts", async () => {
  fetchMock.mockResolvedValueOnce(session("Palak")).mockResolvedValueOnce(session("Rishav"));
  mount();
  await vi.waitFor(() => expect(mocks.name).toHaveBeenLastCalledWith("Palak"));
  const pageshow = vi.mocked(window.addEventListener).mock.calls.find(([event]) => event === "pageshow")![1] as () => void;
  pageshow();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  await vi.waitFor(() => expect(mocks.name).toHaveBeenLastCalledWith("Rishav"));
  expect(mocks.checked).toHaveBeenLastCalledWith(true);
});

it("ignores identity JSON that finishes after a newer session check", async () => {
  let finishOld!: (value: unknown) => void;
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: () => new Promise(resolve => { finishOld = resolve; }) }).mockResolvedValueOnce(session("Rishav"));
  mount();
  await vi.waitFor(() => expect(finishOld).toBeDefined());
  onLogout();
  await vi.waitFor(() => expect(mocks.name).toHaveBeenLastCalledWith("Rishav"));
  finishOld({ data: { user: { name: "Palak" } } });
  await Promise.resolve();
  expect(mocks.name).not.toHaveBeenCalledWith("Palak");
});

it("keeps the welcome screen hidden when the session identity is missing", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: {} }) });
  mount();
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
  await Promise.resolve();
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
  expect(mocks.name).not.toHaveBeenCalled();
});
