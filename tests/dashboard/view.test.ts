import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DashboardScreen } from "../../src/components/dashboard/dashboard-screen";
import { CelebrationArtwork } from "../../src/components/celebration/celebration-artwork";
import { TaskSummary } from "../../src/components/tasks/task-summary";
import type { Workspace } from "../../src/shared/wedding";

type Element = React.ReactElement<Record<string, unknown>>;
function elements(node: React.ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!React.isValidElement<Record<string, unknown>>(node)) return [];
  const children = typeof node.type === "function" && ["PlanningSection", "DashboardNavigation"].includes(node.type.name)
    ? (node.type as (props: Record<string, unknown>) => React.ReactNode)(node.props)
    : node.props.children as React.ReactNode;
  return [node, ...elements(children)];
}
function text(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join(" ");
  if (React.isValidElement<Record<string, unknown>>(node)) {
    if (typeof node.type === "function" && ["PlanningSection", "DashboardNavigation"].includes(node.type.name)) return text((node.type as (props: Record<string, unknown>) => React.ReactNode)(node.props));
    return text(node.props.children as React.ReactNode);
  }
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}
const workspace: Workspace = { id: "saved-wedding", title: "Our shared celebration", brideName: "Aditi", groomName: "Kabir", weddingDate: "2028-02-29", city: "Jaipur", country: "India", role: "ADMIN", adminSlot: "BRIDE" };
beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => vi.unstubAllGlobals());

it("displays supplied wedding identity and calendar day instead of Stitch sample data", () => {
  const tree = DashboardScreen({ workspace, name: "Aditi Organizer", busy: false, onSignOut: vi.fn() });
  const visible = text(tree);
  for (const value of [workspace.title, "Aditi", "Kabir", "29 February 2028", "Jaipur", "India", "Bride · Administrator"]) expect(visible).toContain(value);
  expect(visible).not.toMatch(/Palak|Rishav|480|392|42,80,000|87 days|Royal Decorators/);
  expect(visible).toContain("Not available yet");
  expect(elements(tree).filter(node => node.props.className === "dashboard-soon").length).toBeGreaterThanOrEqual(5);
  expect(elements(tree).filter(node => node.type === TaskSummary)).toHaveLength(1);
});

it("uses static approved keepsake artwork and delegates replay without product mutations", () => {
  const play = vi.fn();
  const nodes = elements(DashboardScreen({ workspace, name: "Aditi", busy: false, onSignOut: vi.fn(), onReplay: play }));
  expect(nodes.filter(node => node.type === CelebrationArtwork)).toHaveLength(1);
  expect(nodes.find(node => node.type === CelebrationArtwork)?.props.animate).toBe(false);
  expect(nodes.some(node => typeof node.type === "function" && /CelebrationCard|CelebrationConfetti/.test(node.type.name))).toBe(false);
  const replay = nodes.find(node => node.type === "button" && text(node).includes("Replay Celebration"))!;
  expect(replay.props.disabled).toBe(false);
  (replay.props.onClick as () => void)();
  expect(play).toHaveBeenCalledOnce();
  expect(text(replay)).not.toContain("Coming soon");
});

it("supports Manager context and delegates logout to the existing session owner", () => {
  const logout = vi.fn();
  const tree = DashboardScreen({ workspace: { ...workspace, role: "MANAGER", adminSlot: null, city: "", country: "" }, name: "Priya", busy: false, onSignOut: logout });
  expect(text(tree)).toContain("Manager");
  expect(text(tree)).not.toContain("Administrator");
  const button = elements(tree).find(node => node.type === "button" && text(node).includes("Sign Out"))!;
  (button.props.onClick as () => void)();
  expect(logout).toHaveBeenCalledOnce();
});
