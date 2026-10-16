import React, { useEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Workspace } from "../../src/shared/wedding";
const mocks = vi.hoisted(() => ({ acknowledge: vi.fn(), states: [] as unknown[], refs: [] as { current: unknown }[], cursor: 0, refCursor: 0 }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(),
  useState: (initial: unknown) => { const i = mocks.cursor++; if (!(i in mocks.states)) mocks.states[i] = initial; return [mocks.states[i], (value: unknown) => { mocks.states[i] = value; }]; },
  useEffect: vi.fn(), useRef: (value: unknown) => { const i = mocks.refCursor++; return mocks.refs[i] ??= { current: value }; }, useCallback: (fn: unknown) => fn,
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
}));
vi.mock("../../src/app/dashboard/actions", () => ({ acknowledgeCelebration: mocks.acknowledge }));
vi.mock("../../src/components/celebration/celebration-card", () => ({ CelebrationCard: () => null }));
vi.mock("../../src/components/dashboard/dashboard-screen", () => ({ DashboardScreen: () => null }));
import { DashboardExperience, keepCelebrationFocus } from "../../src/components/dashboard/dashboard-experience";
type Element = React.ReactElement<Record<string, unknown>>;
function elements(node: React.ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  return React.isValidElement<Record<string, unknown>>(node) ? [node, ...elements(node.props.children as React.ReactNode)] : [];
}
const workspace: Workspace = { id: "a".repeat(24), title: "Our wedding", brideName: "Palak", groomName: "Rishav", weddingDate: "2028-02-29", city: "", country: "", role: "ADMIN", adminSlot: "BRIDE", creationCelebrationPending: true };
const storage = new Map<string, string>();
function render(pending = true) {
  mocks.cursor = 0; mocks.refCursor = 0;
  return elements(DashboardExperience({ userId: "creator", workspace: { ...workspace, creationCelebrationPending: pending }, name: "Palak", busy: false, onSignOut: vi.fn() }));
}
function overlay(nodes: Element[]) { return nodes.find(n => typeof n.type === "function" && n.type.name === "CreationCelebration"); }
function call(node: Element, name: string) { (node.props[name] as () => void)(); }
function finish(pending = true) { call(overlay(render(pending))!, "onFlightComplete"); }
function openReplay(pending = false) {
  call(render(pending).find(n => typeof n.type === "function" && n.type.name === "DashboardScreen")!, "onReplay");
  finish(pending);
}
beforeEach(() => {
  mocks.states = []; mocks.refs = []; mocks.cursor = 0; mocks.refCursor = 0; mocks.acknowledge.mockReset(); storage.clear();
  vi.stubGlobal("React", React);
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
});
afterEach(() => vi.unstubAllGlobals());
it("opens only for server-eligible creators without acknowledging on reads", () => {
  expect(overlay(render())).toBeDefined(); expect(overlay(render(false))).toBeUndefined();
  expect(mocks.acknowledge).not.toHaveBeenCalled();
});
it("replays repeatedly for legacy weddings without acknowledgement or retry-state writes", () => {
  for (let i = 0; i < 2; i++) {
    openReplay(); expect(overlay(render(false))!.props.replay).toBe(true);
    call(overlay(render(false))!, "onContinue"); finish(false);
    expect(overlay(render(false))).toBeUndefined();
  }
  expect(mocks.acknowledge).not.toHaveBeenCalled(); expect(storage.size).toBe(0);
});
it("keeps pending-save recovery intact during voluntary replay", () => {
  storage.set(`bandhanhq:celebration-pending:creator:${workspace.id}`, "pending");
  openReplay(true); call(overlay(render())!, "onContinue"); finish();
  expect(storage.size).toBe(1); expect(mocks.acknowledge).not.toHaveBeenCalled();
});
it("does not wait for acknowledgement to admit Dashboard entry and retains scoped recovery on failure", async () => {
  let resolve!: (result: { ok: boolean }) => void;
  mocks.acknowledge.mockImplementation(() => new Promise(done => { resolve = done; }));
  call(overlay(render())!, "onContinue"); finish();
  expect(overlay(render())).toBeUndefined();
  expect(mocks.acknowledge).toHaveBeenCalledWith(workspace.id);
  expect([...storage.keys()]).toEqual([`bandhanhq:celebration-pending:creator:${workspace.id}`]);
  resolve({ ok: false }); await vi.waitFor(() => expect(mocks.states[2]).toBe(true));
  mocks.states = []; mocks.refs = []; // Reload after failed acknowledgement.
  const recovered = render(); expect(overlay(recovered)).toBeUndefined();
  expect(recovered.some(n => n.type === "button" && n.props.children === "Retry saving")).toBe(true);
});
it("clears the retry hint after success without reopening from a stale session DTO", async () => {
  mocks.acknowledge.mockResolvedValue({ ok: true });
  call(overlay(render())!, "onContinue"); finish();
  await vi.waitFor(() => expect(storage.size).toBe(0));
  expect(overlay(render())).toBeUndefined();
});
it.each([false, true])("wraps keyboard focus inside the modal (Shift=%s)", shiftKey => {
  const first = { closest: () => null, getClientRects: () => [1], focus: vi.fn() };
  const last = { closest: () => null, getClientRects: () => [1], focus: vi.fn() };
  const modal = { querySelectorAll: () => [first, last], contains: () => true };
  vi.stubGlobal("document", { activeElement: shiftKey ? first : last });
  const event = { key: "Tab", shiftKey, currentTarget: modal, preventDefault: vi.fn() };
  keepCelebrationFocus(event as unknown as React.KeyboardEvent<HTMLDialogElement>);
  expect(event.preventDefault).toHaveBeenCalled(); expect((shiftKey ? last : first).focus).toHaveBeenCalled();
});

it.each([false, true])("releases native modality and scroll lock on unmount (replay=%s) without acknowledging", replay => {
  const node = overlay(render())!;
  const modal = { open: false, showModal: vi.fn(), close: vi.fn(), focus: vi.fn() };
  vi.stubGlobal("HTMLElement", class {});
  vi.stubGlobal("document", { activeElement: null, body: { style: { overflow: "auto" } } });
  mocks.refCursor = 0; mocks.refs = [{ current: modal }];
  vi.mocked(useEffect).mockClear();
  (node.type as (props: Record<string, unknown>) => React.ReactNode)({ ...node.props, replay });
  const effect = vi.mocked(useEffect).mock.calls[0][0];
  const cleanup = effect();
  expect(modal.showModal).toHaveBeenCalledOnce();
  expect(document.body.style.overflow).toBe("hidden");
  if (typeof cleanup === "function") cleanup();
  expect(modal.close).toHaveBeenCalledOnce();
  expect(document.body.style.overflow).toBe("auto");
  expect(mocks.acknowledge).not.toHaveBeenCalled();
  expect(storage.size).toBe(0);
});
