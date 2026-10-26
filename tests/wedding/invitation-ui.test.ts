import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const hooks = vi.hoisted(() => ({ index: 0, values: [] as unknown[], setters: [] as Array<(value: unknown) => void> }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const i = hooks.index++; if (!(i in hooks.values)) hooks.values[i] = initial;
    const setter = (value: unknown) => { hooks.values[i] = typeof value === "function" ? value(hooks.values[i]) : value; };
    return [hooks.values[i], setter];
  },
  useRef: (initial: unknown) => { const i = hooks.index++; if (!(i in hooks.values)) hooks.values[i] = { current: initial }; return hooks.values[i]; },
}));
import { InviteForm } from "../../src/components/wedding/team-invitations";
type Node = React.ReactElement<Record<string, unknown>>;
const fetchMock = vi.fn(); const changed = vi.fn();
beforeEach(() => { hooks.index = 0; hooks.values = []; vi.clearAllMocks(); vi.stubGlobal("React", React); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());
function render() { hooks.index = 0; return InviteForm({ kind: "PARTNER", position: "Groom Admin", onChange: changed }) as Node; }
function children(tree: Node) { return React.Children.toArray(tree.props.children as React.ReactNode).filter(React.isValidElement) as Node[]; }
function fill() {
  const tree = render(); const field = children(tree).find(node => node.type === "input")!;
  (field.props.onChange as (event: unknown) => void)({ target: { value: "test@example.com" } }); return render();
}
const submit = (tree: Node) => (tree.props.onSubmit as (event: unknown) => Promise<void>)({ preventDefault: vi.fn() });
it("explains acceptance without claiming a test-recipient restriction", () => {
  const message = children(render()).find(node => node.type === "p")!.props.children;
  expect(message).toContain("signing in and accepting");
  expect(message).not.toContain("test recipients");
});
it("locks repeated clicks, displays loading, and resets only after success", async () => {
  let finish!: (value: unknown) => void;
  fetchMock.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const tree = fill(); const first = submit(tree); await submit(tree);
  expect(fetchMock).toHaveBeenCalledTimes(1); expect(children(render()).find(node => node.type === "button")!.props.disabled).toBe(true);
  finish({ ok: true, json: async () => ({ data: { message: "Provider accepted; delivery unconfirmed." } }) }); await first;
  const final = render(); expect(children(final).find(node => node.type === "input")!.props.value).toBe(""); expect(changed).toHaveBeenCalledTimes(1);
});
it("preserves email and the submission identity after an unknown network outcome", async () => {
  fetchMock.mockRejectedValue(Error("network")); await submit(fill()); await submit(render());
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).operationId).toBe(JSON.parse(fetchMock.mock.calls[1][1].body).operationId);
  expect(children(render()).find(node => node.type === "input")!.props.value).toBe("test@example.com");
  expect(children(render()).find(node => node.type === "p")!.props.role).toBe("alert");
});
it("preserves rejected email with inline server validation and releases loading", async () => {
  fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: { message: "Only approved test recipients." } }) });
  await submit(fill()); const tree = render(); expect(children(tree).find(node => node.type === "input")!.props.value).toBe("test@example.com");
  expect(children(tree).find(node => node.type === "p")!.props.children).toBe("Only approved test recipients."); expect(children(tree).find(node => node.type === "button")!.props.disabled).toBe(false);
});
