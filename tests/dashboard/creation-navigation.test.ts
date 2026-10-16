import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ replace: vi.fn() }));
const input = { adminSlot: "GROOM", brideName: "Palak", groomName: "Rishav", title: "Our wedding", weddingDate: "2028-02-29", city: "", country: "" };
vi.mock("react", async importOriginal => ({ ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => [initial && typeof initial === "object" && "adminSlot" in initial ? input : initial, vi.fn()],
  useRef: (initial: unknown) => ({ current: initial }),
}));
import { WeddingSetup } from "../../src/components/wedding/wedding-screen";
function form(node: React.ReactNode): React.ReactElement<{ onSubmit: (event: { preventDefault: () => void }) => Promise<void> }> | undefined {
  if (Array.isArray(node)) return node.map(form).find(Boolean);
  if (!React.isValidElement<{ children?: React.ReactNode; onSubmit?: (event: { preventDefault: () => void }) => Promise<void> }>(node)) return;
  if (node.type === "form") return node as ReturnType<typeof form>;
  return form(node.props.children);
}
beforeEach(() => { vi.stubGlobal("React", React); vi.stubGlobal("window", { location: { replace: mocks.replace } }); mocks.replace.mockClear(); });
afterEach(() => vi.unstubAllGlobals());

it("opens the canonical dashboard only after creation confirms success", async () => {
  let finish!: (value: { ok: true }) => void;
  const submit = vi.fn(() => new Promise<{ ok: true }>(resolve => { finish = resolve; }));
  const pending = form(WeddingSetup({ name: "Rishav", submit }))!.props.onSubmit({ preventDefault: vi.fn() });
  expect(mocks.replace).not.toHaveBeenCalled();
  finish({ ok: true }); await pending;
  expect(submit).toHaveBeenCalledWith(input);
  expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
});

it("does not navigate after a failed creation request", async () => {
  await form(WeddingSetup({ name: "Rishav", submit: async () => ({ ok: false, message: "Service unavailable" }) }))!.props.onSubmit({ preventDefault: vi.fn() });
  expect(mocks.replace).not.toHaveBeenCalled();
});
