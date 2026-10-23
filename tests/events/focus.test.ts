import React from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { emptyEvent } from "../../src/shared/events";
const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0, effects: [] as { callback: () => void; dependencies: unknown[] }[] }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(),
  useState: (initial: unknown) => { const index = hooks.stateIndex++; if (!(index in hooks.states)) hooks.states[index] = initial; return [hooks.states[index], (value: unknown) => { hooks.states[index] = typeof value === "function" ? value(hooks.states[index]) : value; }]; },
  useRef: (value: unknown) => { const index = hooks.refIndex++; return hooks.refs[index] ??= { current: value }; },
  useCallback: (fn: unknown) => fn,
  useEffect: (callback: () => void, dependencies: unknown[]) => hooks.effects.push({ callback, dependencies }),
}));
import { EventsContent } from "../../src/components/events/events-content";
type Element = React.ReactElement<Record<string, unknown>>;
function nodes(node: React.ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return React.isValidElement<Record<string, unknown>>(node) ? [node, ...nodes(node.props.children as React.ReactNode)] : [];
}
let dependencies: unknown[] | undefined;
const focus = vi.fn();
function render() {
  hooks.stateIndex = 0; hooks.refIndex = 0; hooks.effects = [];
  const tree = nodes(EventsContent({ workspace: { id: "wedding", title: "Our Wedding", brideName: "Palak", groomName: "Rishav", weddingDate: "2027-02-10", city: "", country: "", role: "ADMIN", adminSlot: "BRIDE" } }));
  // Emulate React committing the panel ref and dependency-controlled focus effect.
  const section = tree.find(node => node.type === "section" && (node.props.className === "event-editor" || node.props.className === "event-detail"));
  if (section) (section.props.ref as { current: unknown }).current = { focus };
  const effect = hooks.effects[1];
  if (!dependencies || effect.dependencies.some((value, index) => !Object.is(value, dependencies![index]))) effect.callback();
  dependencies = effect.dependencies;
  return tree;
}
beforeEach(() => {
  hooks.states = [{ items: [], primaryEventId: null, nextCursor: null }]; hooks.refs = []; dependencies = undefined; focus.mockReset();
});
it("focuses a newly opened editor once and preserves input focus across every typed character", () => {
  const create = render().find(node => node.type === "button" && node.props.children === "+ Create Event")!;
  (create.props.onClick as () => void)(); render(); expect(focus).toHaveBeenCalledTimes(1);
  for (const key of ["name", "venueName", "address", "city"]) {
    for (const value of ["M", "Me", "Meh", "Mehe", "Mehen", "Mehendi", "Mehend", "Mehendi ceremony"]) {
      const input = render().find(node => node.type === "input" && node.props.name === key)!;
      (input.props.onChange as (event: unknown) => void)({ target: { value } });
      const next = render().find(node => node.type === "input" && node.props.name === key)!;
      expect(next.props.value).toBe(value); expect(focus).toHaveBeenCalledTimes(1);
    }
  }
});
it("focuses details and edit panels on transitions but does not refocus status or description changes", () => {
  hooks.states[2] = { ...emptyEvent, id: "event", version: 1, name: "Haldi", startAt: "2027-02-10T10:00:00Z", endAt: null };
  const edit = render().find(node => node.type === "button" && node.props.children === "Edit Event")!;
  expect(focus).toHaveBeenCalledTimes(1); (edit.props.onClick as () => void)();
  let tree = render(); expect(focus).toHaveBeenCalledTimes(2);
  const description = tree.find(node => node.type === "textarea")!;
  (description.props.onChange as (event: unknown) => void)({ target: { value: "Come celebrate with us" } });
  tree = render(); const status = tree.find(node => node.type === "select")!;
  (status.props.onChange as (event: unknown) => void)({ target: { value: "ONGOING" } });
  render(); expect(focus).toHaveBeenCalledTimes(2);
});
