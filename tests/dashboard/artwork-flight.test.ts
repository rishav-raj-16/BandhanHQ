import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { animateArtworkFlight, boxInViewport } from "../../src/components/dashboard/artwork-flight";

const from = { left: 20, top: 20, width: 400, height: 240 };
const to = { left: 700, top: 400, width: 100, height: 60 };
const listeners = new Map<string, () => void>();
let reduced = false;
beforeEach(() => {
  listeners.clear(); reduced = false; vi.useFakeTimers();
  vi.stubGlobal("innerWidth", 1280); vi.stubGlobal("innerHeight", 720);
  vi.stubGlobal("window", { matchMedia: () => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() }), addEventListener: (name: string, fn: () => void) => listeners.set(name, fn), removeEventListener: (name: string) => listeners.delete(name) });
  vi.stubGlobal("document", { hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function element(finished: Promise<void> = new Promise(() => {})) {
  const animation = { finished, cancel: vi.fn() };
  const node = { style: {}, hidden: false, animate: vi.fn(() => animation) };
  return { node: node as unknown as HTMLElement, animation };
}
it("rejects offscreen, zero and nonfinite geometry rather than distorting or forcing scroll", () => {
  expect(boxInViewport(from, 1280, 720)).toBe(true);
  for (const box of [null, { ...from, top: 900 }, { ...from, width: 0 }, { ...from, left: NaN }]) expect(boxInViewport(box, 1280, 720)).toBe(false);
});
it("transforms only artwork geometry and completes within the safety deadline", () => {
  const { node, animation } = element(); const done = vi.fn();
  animateArtworkFlight(node, from, to, done);
  expect(node.animate).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ transform: "translate(680px, 380px) scale(0.25, 0.25)" })]), expect.objectContaining({ duration: 650 }));
  vi.advanceTimersByTime(1000); expect(done).toHaveBeenCalledOnce(); expect(animation.cancel).toHaveBeenCalled();
});
it("completes immediately for reduced motion and offscreen destinations", () => {
  for (const offscreen of [false, true]) {
    reduced = !offscreen; const { node } = element(); const done = vi.fn();
    animateArtworkFlight(node, from, offscreen ? { ...to, top: 1500 } : to, done);
    expect(node.animate).not.toHaveBeenCalled(); expect(done).toHaveBeenCalledOnce();
  }
});
it("handles animation failure and resize exactly once", async () => {
  const rejected = element(Promise.reject(Error("animation unavailable"))); const failDone = vi.fn();
  animateArtworkFlight(rejected.node, from, to, failDone); await Promise.resolve();
  expect(failDone).toHaveBeenCalledOnce();
  const { node } = element(); const resizeDone = vi.fn(); animateArtworkFlight(node, from, to, resizeDone);
  listeners.get("resize")!(); vi.advanceTimersByTime(1500); expect(resizeDone).toHaveBeenCalledOnce();
});
it("cancels without updating unmounted components", () => {
  const { node, animation } = element(); const done = vi.fn();
  const cleanup = animateArtworkFlight(node, from, to, done); cleanup(); vi.advanceTimersByTime(1500);
  expect(animation.cancel).toHaveBeenCalled(); expect(done).not.toHaveBeenCalled();
});

it("hides the flight SVG before cancellation removes its final transform", async () => {
  const { node, animation } = element(Promise.resolve());
  const order: string[] = [];
  animation.cancel.mockImplementation(() => {
    expect(node.style.visibility).toBe("hidden");
    order.push("cancel");
  });
  animateArtworkFlight(node, from, to, () => {
    expect(node.style.visibility).toBe("hidden");
    order.push("complete");
  });
  await Promise.resolve();
  expect(order).toEqual(["cancel", "complete"]);
});
