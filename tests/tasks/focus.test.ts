import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0, effects: [] as { callback: () => void; dependencies: unknown[] }[] }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(),
  useState: (initial: unknown) => { const index = hooks.stateIndex++; if (!(index in hooks.states)) hooks.states[index] = initial; return [hooks.states[index], (value: unknown) => { hooks.states[index] = typeof value === "function" ? value(hooks.states[index]) : value; }]; },
  useRef: (value: unknown) => { const index = hooks.refIndex++; return hooks.refs[index] ??= { current: value }; }, useCallback: (fn: unknown) => fn,
  useEffect: (callback: () => void, dependencies: unknown[]) => hooks.effects.push({ callback, dependencies }),
}));
import { TasksContent } from "../../src/components/tasks/tasks-content";
type Element = React.ReactElement<Record<string, unknown>>;
function nodes(node: React.ReactNode): Element[] { if (Array.isArray(node)) return node.flatMap(nodes); return React.isValidElement<Record<string, unknown>>(node) ? [node, ...nodes(node.props.children as React.ReactNode)] : []; }
let dependencies: unknown[] | undefined; const focus = vi.fn();
function render() {
  hooks.stateIndex = 0; hooks.refIndex = 0; hooks.effects = [];
  const tree = nodes(TasksContent({ workspace: { id: "wedding", title: "Our Wedding", brideName: "Palak", groomName: "Rishav", weddingDate: "2027-02-10", city: "", country: "", role: "ADMIN", adminSlot: "BRIDE" } }));
  const panel = tree.find(node => node.type === "section" && node.props.className === "tasks-editor dashboard-card"); if (panel) (panel.props.ref as { current: unknown }).current = { focus };
  const effect = hooks.effects[2]; if (!dependencies || effect.dependencies.some((value, index) => !Object.is(value, dependencies![index]))) effect.callback(); dependencies = effect.dependencies; return tree;
}
beforeEach(() => { vi.stubGlobal("React", React); vi.stubGlobal("window", { scrollY: 420, scrollTo: vi.fn(), confirm: vi.fn(() => false) }); vi.stubGlobal("document", { getElementById: vi.fn() }); hooks.states = []; hooks.states[2] = { items: [], members: [], today: "2026-10-26", stats: { total: 0, completed: 0, todo: 0, inProgress: 0, overdue: 0 } }; hooks.refs = []; dependencies = undefined; focus.mockReset(); });
afterEach(() => vi.unstubAllGlobals());
it("preserves title/description input focus while typing into a new task", () => {
  (render().find(node => node.type === "button" && node.props.children === "+ Add Task")!.props.onClick as () => void)(); render(); expect(focus).toHaveBeenCalledTimes(1);
  for (const value of ["M", "Me", "Mehendi artist"]) { const input = render().find(node => node.type === "input" && node.props.maxLength === 160 && node.props.required)!; (input.props.onChange as (event: unknown) => void)({ target: { value } }); expect(render().find(node => node.type === "input" && node.props.required)!.props.value).toBe(value); expect(focus).toHaveBeenCalledTimes(1); }
  const description = render().find(node => node.type === "textarea")!; (description.props.onChange as (event: unknown) => void)({ target: { value: "Bring the details together" } }); render(); expect(focus).toHaveBeenCalledTimes(1);
});
it("shows only the editor and protects dirty drafts when Cancel is pressed", () => {
  (render().find(node => node.type === "button" && node.props.children === "+ Add Task")!.props.onClick as () => void)();
  let tree = render(); expect(tree.some(node => node.props["aria-label"] === "Planning checklist")).toBe(false); expect(tree.some(node => node.props.className === "tasks-filters")).toBe(false);
  (tree.find(node => node.type === "input" && node.props.required)!.props.onChange as (event: unknown) => void)({ target: { value: "Unsaved detail" } });
  tree = render(); (tree.find(node => node.type === "button" && node.props.children === "Cancel")!.props.onClick as () => void)();
  expect(render().some(node => node.type === "dialog")).toBe(true); expect(render().some(node => node.type === "input" && node.props.value === "Unsaved detail")).toBe(true);
  (render().find(node => node.type === "button" && node.props.children === "Keep editing")!.props.onClick as () => void)(); expect(render().some(node => node.type === "dialog")).toBe(false);
  (render().find(node => node.type === "button" && node.props.children === "Cancel")!.props.onClick as () => void)();
  (render().find(node => node.type === "button" && node.props.children === "Discard changes")!.props.onClick as () => void)(); expect(render().some(node => node.props["aria-label"] === "Planning checklist")).toBe(true);
});
it("closes an unchanged editor without prompting", () => {
  (render().find(node => node.type === "button" && node.props.children === "+ Add Task")!.props.onClick as () => void)();
  (render().find(node => node.type === "button" && node.props.children === "Cancel")!.props.onClick as () => void)();
  expect(window.confirm).not.toHaveBeenCalled(); expect(render().some(node => node.props.className === "tasks-filters")).toBe(true);
});
it("expands details within one card at a time without a second task panel", () => {
  const page = hooks.states[2] as { items: unknown[] }; page.items = ["a", "b"].map(id => ({ id, title: `Task ${id}`, description: `Details ${id}`, status: "TODO", priority: "MEDIUM", dueDate: "", assignedToUserId: null, eventId: null, version: 1, createdAt: "2026-10-26T10:00:00Z", completedAt: null }));
  (render().find(node => node.type === "button" && node.props.children === "Task a")!.props.onClick as () => void)();
  let tree = render(); expect(tree.filter(node => node.props.className === "task-expanded")).toHaveLength(1); expect(tree.some(node => node.type === "section" && node.props.className === "tasks-editor dashboard-card")).toBe(false);
  (tree.find(node => node.type === "button" && node.props.children === "Task b")!.props.onClick as () => void)(); tree = render(); expect(tree.filter(node => node.props.className === "task-expanded")).toHaveLength(1); expect(tree.some(node => node.type === "p" && node.props.children === "Details b")).toBe(true);
  (tree.find(node => node.type === "button" && node.props.children === "Task b")!.props.onClick as () => void)(); expect(render().filter(node => node.props.className === "task-expanded")).toHaveLength(0);
});
it("retains filter input across an unchanged create/cancel cycle", () => {
  const search = render().find(node => node.type === "input" && node.props.placeholder === "Find a detail in your plan…")!;
  (search.props.onChange as (event: unknown) => void)({ target: { value: "venue" } });
  (render().find(node => node.type === "button" && node.props.children === "+ Add Task")!.props.onClick as () => void)();
  (render().find(node => node.type === "button" && node.props.children === "Cancel")!.props.onClick as () => void)();
  expect(render().find(node => node.type === "input" && node.props.placeholder === "Find a detail in your plan…")!.props.value).toBe("venue");
});
it("starts with collapsed filters and preserves unapplied search when toggled", () => {
  let tree = render();
  expect(tree.find(node => node.props.id === "tasks-filter-panel")!.props.hidden).toBe(true);
  expect(tree.some(node => node.props["aria-label"] === "Planning checklist")).toBe(true);
  const toggle = () => (render().find(node => node.props["aria-controls"] === "tasks-filter-panel")!.props.onClick as () => void)();
  toggle(); tree = render(); expect(tree.find(node => node.props.id === "tasks-filter-panel")!.props.hidden).toBe(false);
  (tree.find(node => node.props.placeholder === "Find a detail in your plan…")!.props.onChange as (event: unknown) => void)({ target: { value: "flowers" } });
  toggle(); tree = render(); expect(tree.find(node => node.props.id === "tasks-filter-panel")!.props.hidden).toBe(true);
  expect(tree.some(node => node.props.className === "tasks-active-filters")).toBe(false);
  toggle(); expect(render().find(node => node.props.placeholder === "Find a detail in your plan…")!.props.value).toBe("flowers");
});
it("keeps applied-filter feedback visible while collapsed and clears without leaving My Tasks", () => {
  (render().find(node => node.props.children === "My Tasks")!.props.onClick as () => void)();
  (render().find(node => node.props.placeholder === "Find a detail in your plan…")!.props.onChange as (event: unknown) => void)({ target: { value: "flowers" } });
  (render().find(node => node.props.id === "tasks-filter-panel")!.props.onSubmit as (event: unknown) => void)({ preventDefault: vi.fn() });
  let tree = render(); expect(tree.find(node => node.props.id === "tasks-filter-panel")!.props.hidden).toBe(true);
  expect(JSON.stringify(tree.find(node => node.props.className === "tasks-active-filters")!.props.children)).toContain("1 filter applied");
  (tree.find(node => node.props.children === "Clear filters")!.props.onClick as () => void)();
  tree = render(); expect(tree.some(node => node.props.className === "tasks-active-filters")).toBe(false);
  expect(tree.find(node => node.props.children === "My Tasks")!.props["aria-pressed"]).toBe(true);
  expect(tree.find(node => node.props.placeholder === "Find a detail in your plan…")!.props.value).toBe("");
});
