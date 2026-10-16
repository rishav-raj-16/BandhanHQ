import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "celebration-font" }) }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useId: () => "celebration-contract",
  useState: (initial: unknown) => [initial, vi.fn()],
}));
import { CelebrationCard } from "../../src/components/celebration/celebration-card";

type Element = React.ReactElement<Record<string, unknown>>;
function elements(node: React.ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!React.isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elements(node.props.children as React.ReactNode)];
}
function text(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join("");
  if (React.isValidElement<Record<string, unknown>>(node)) return text(node.props.children as React.ReactNode);
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}
beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); });

it("uses caller identity/date and delegates Start Planning without prototype behavior", () => {
  const start = vi.fn();
  const tree = CelebrationCard({ coupleNames: ["Aditi", "Kabir"], weddingDate: "2027-01-01", onStartPlanning: start, animateArtwork: false });
  const nodes = elements(tree);
  expect(text(nodes.find(node => node.type === "h1"))).toBe("Congratulations, Aditi & Kabir!");
  const time = nodes.find(node => node.type === "time")!;
  expect(time.props.dateTime).toBe("2027-01-01");
  expect(text(time)).toBe("January 1, 2027");
  const button = nodes.find(node => node.type === "button")!;
  (button.props.onClick as () => void)();
  expect(start).toHaveBeenCalledOnce();
  expect(text(tree)).not.toMatch(/Replay|Preview only|Sample data/);
  expect(nodes.filter(node => node.type === "button")).toHaveLength(1);
});

it.each(["2026-02-30", "invalid"])("handles an invalid calendar date safely: %s", weddingDate => {
  const tree = CelebrationCard({ coupleNames: ["Palak", "Rishav"], weddingDate, onStartPlanning: vi.fn() });
  expect(text(tree)).toContain("Wedding date to be confirmed");
  expect(text(tree)).not.toContain("Invalid Date");
});

it("provides a motion stop control for the ongoing decorative animation", () => {
  const nodes = elements(CelebrationCard({ coupleNames: ["Palak", "Rishav"], weddingDate: "2026-10-24", onStartPlanning: vi.fn() }));
  const pause = nodes.find(node => node.type === "button" && text(node) === "Pause animation")!;
  expect(pause).toBeDefined();
  expect(pause.props["aria-pressed"]).toBe(false);
});
it("omits its own CTA when the modal provides the single persistent Start Planning button", () => {
  const tree = CelebrationCard({ coupleNames: ["Palak", "Rishav"], weddingDate: "2026-12-24", onStartPlanning: vi.fn(), showStartPlanning: false });
  expect(text(tree)).not.toContain("Start Planning");
  expect(text(tree)).toContain("Pause animation");
});
