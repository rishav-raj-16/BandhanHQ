import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ effect: vi.fn(), checked: vi.fn(), subscribe: vi.fn(), notify: vi.fn() }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  let state = 0;
  return { ...actual, useEffect: mocks.effect, useState: (initial: unknown) => [initial, state++ % 3 === 0 ? mocks.checked : vi.fn()] };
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

it("hides success and rechecks the server after another tab logs out", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200 }).mockResolvedValueOnce({ ok: false, status: 401 });
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  onLogout();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/auth/session", { cache: "no-store", credentials: "same-origin" });
});

it("ignores an older successful response arriving after logout revalidation", async () => {
  let finishOld!: (value: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((resolve) => { finishOld = resolve; })).mockResolvedValueOnce({ ok: false, status: 401 });
  mount();
  onLogout();
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  finishOld({ ok: true, status: 200 });
  await Promise.resolve();
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
});

it("does not restore authenticated UI when revalidation fails", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200 }).mockRejectedValueOnce(new Error("offline"));
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  onLogout();
  await Promise.resolve();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  expect(replace).not.toHaveBeenCalled();
});
