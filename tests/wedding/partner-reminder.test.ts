import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const hooks = vi.hoisted(() => ({ index: 0, values: [] as unknown[], effects: [] as Array<() => void | (() => void)> }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), useState: (initial: unknown) => { const i = hooks.index++; if (!(i in hooks.values)) hooks.values[i] = initial; return [hooks.values[i], (value: unknown) => { hooks.values[i] = value; }]; }, useEffect: (effect: () => void) => { hooks.effects.push(effect); } }));
import { PartnerReminder, reminderCopy, reminderKey } from "../../src/components/dashboard/partner-reminder";
import type { Workspace } from "../../src/shared/wedding";
const workspace = { id: "wedding", role: "ADMIN" } as Workspace;
const payload = { userId: "user", weddingId: "wedding", state: "INVITE", slot: "GROOM", name: "Rishav", fingerprint: "vacant:none:INVITE:" } as const;
const fetchMock = vi.fn(); const listeners = new Map<string, () => Promise<void>>(); const storage = new Map<string, string>();
const fallback = React.createElement("p", {}, "Planning features are on their way.");
beforeEach(() => {
  hooks.index = 0; hooks.values = []; hooks.effects = []; listeners.clear(); storage.clear(); vi.stubGlobal("React", React);
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ data: payload }) }); vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { addEventListener: (name: string, callback: () => Promise<void>) => listeners.set(name, callback), removeEventListener: (name: string) => listeners.delete(name) });
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => storage.get(key), setItem: (key: string, value: string) => storage.set(key, value) });
});
afterEach(() => vi.unstubAllGlobals());
function render(role = "ADMIN") { hooks.index = 0; return PartnerReminder({ workspace: { ...workspace, role } as Workspace, children: fallback }); }
async function settle() { await new Promise(resolve => setTimeout(resolve, 0)); }
function children(tree: React.ReactNode): React.ReactElement<Record<string, unknown>>[] { if (!React.isValidElement<Record<string, unknown>>(tree)) return []; const nested = React.Children.toArray(tree.props.children as React.ReactNode).filter(React.isValidElement) as React.ReactElement<Record<string, unknown>>[]; return [...nested, ...nested.flatMap(children)]; }
it("offers the existing partner deep link and dismisses by organizer, wedding and state for this session", async () => {
  expect(render()).toBe(fallback); const cleanup = hooks.effects[0](); await settle();
  const tree = render(); const link = children(tree).find(node => node.props.href); expect(link!.props.href).toBe("/settings/team#partner");
  const dismiss = children(tree).find(node => node.type === "button")!; (dismiss.props.onClick as () => void)();
  expect(storage.get(reminderKey(payload))).toBe(payload.fingerprint); expect(render()).toBe(fallback);
  // A changed server state must invalidate the earlier dismissal.
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { ...payload, state: "PENDING", fingerprint: "new:pending" } }) }); await listeners.get("focus")!();
  expect(render()).not.toBe(fallback); if (typeof cleanup === "function") cleanup();
});
it("never fetches an Admin reminder for Managers", () => { expect(render("MANAGER")).toBe(fallback); hooks.effects[0](); expect(fetchMock).not.toHaveBeenCalled(); });
it.each([{ ok: false, data: payload }, { ok: true, data: { state: "HIDDEN" } }, { ok: true, data: { ...payload, weddingId: "other" } }])("hides actions for unavailable, occupied or stale tenant state", async response => { fetchMock.mockResolvedValue({ ok: response.ok, json: async () => ({ data: response.data }) }); render(); hooks.effects[0](); await settle(); expect(render()).toBe(fallback); });
it("retains dismissal after remount and separates other identities and weddings", async () => {
  storage.set(reminderKey(payload), payload.fingerprint); render(); hooks.effects[0](); await settle(); expect(render()).toBe(fallback);
  expect(reminderKey({ ...payload, userId: "other" })).not.toBe(reminderKey(payload)); expect(reminderKey({ ...payload, weddingId: "other" })).not.toBe(reminderKey(payload));
});
it("uses truthful pending, expired, failed and uncertain email language", () => {
  expect(reminderCopy({ state: "PENDING" })).toContain("on its way"); expect(reminderCopy({ state: "PENDING" })).not.toContain("delivered"); expect(reminderCopy({ state: "EXPIRED" })).toContain("expired"); expect(reminderCopy({ state: "FAILED" })).toContain("could not be sent"); expect(reminderCopy({ state: "UNKNOWN" })).toContain("unconfirmed");
});
