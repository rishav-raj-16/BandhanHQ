import { afterEach, expect, it, vi } from "vitest";
import { notifyLogout, subscribeToLogout } from "../../src/components/auth/session-notifications";

afterEach(() => vi.unstubAllGlobals());

it("delivers logout to other subscribers without session or credential data", async () => {
  const first = vi.fn();
  const second = vi.fn();
  const stopFirst = subscribeToLogout(first);
  const stopSecond = subscribeToLogout(second);
  const observer = new BroadcastChannel("bandhanhq-organizer-session");
  const message = new Promise<unknown>((resolve) => { observer.onmessage = (event) => resolve(event.data); });
  try {
    notifyLogout();
    expect(await message).toBe("logout");
    await vi.waitFor(() => { expect(first).toHaveBeenCalledOnce(); expect(second).toHaveBeenCalledOnce(); });
  } finally { stopFirst(); stopSecond(); observer.close(); }
});

it("ignores unrelated messages", async () => {
  const listener = vi.fn();
  const stop = subscribeToLogout(listener);
  const sender = new BroadcastChannel("bandhanhq-organizer-session");
  try {
    sender.postMessage("unrelated");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(listener).not.toHaveBeenCalled();
  } finally { stop(); sender.close(); }
});

it("preserves the existing focus/page-show fallback when channels are unavailable", () => {
  vi.stubGlobal("BroadcastChannel", undefined);
  expect(() => { const stop = subscribeToLogout(vi.fn()); notifyLogout(); stop(); }).not.toThrow();
});
