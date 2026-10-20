import React from "react";
vi.mock("react", async importOriginal => ({ ...await importOriginal<typeof import("react")>(), useState: (value: unknown) => [value, vi.fn()] }));
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TeamRoster, Workspace } from "../../src/shared/wedding";
const mocks = vi.hoisted(() => ({ organizer: vi.fn(), membership: vi.fn(), wedding: vi.fn(), roster: vi.fn(), context: vi.fn(), cookie: vi.fn() }));
vi.mock("../../src/server/identity/service", () => ({ resolveOrganizer: mocks.organizer, AuthError: class extends Error {} }));
vi.mock("../../src/server/wedding/repository", () => ({ findActiveMembership: mocks.membership, readWedding: mocks.wedding, readActiveTeam: mocks.roster }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw Error(url); } }));
vi.mock("../../src/components/auth/session-check", () => ({ SessionCheck: () => null }));
vi.mock("../../src/server/identity/config", () => ({ sessionCookieName: () => "organizer" }));
import { getTeamContext } from "../../src/server/wedding/service";
import TeamPage from "../../src/app/settings/team/page";
import { TeamContent } from "../../src/components/wedding/team-screen";
import { DashboardScreen } from "../../src/components/dashboard/dashboard-screen";

const workspace: Workspace = { id: "a".repeat(24), title: "Our wedding", brideName: "Palak", groomName: "Rishav", weddingDate: "2028-02-29", city: "", country: "", role: "ADMIN", adminSlot: "BRIDE" };
const team: TeamRoster = { members: [{ id: "membership", name: "Palak Organizer", role: "ADMIN", adminSlot: "BRIDE", isYou: true }], hasMoreManagers: false };
type Element = React.ReactElement<Record<string, unknown>>;
function nodes(value: React.ReactNode): Element[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!React.isValidElement<Record<string, unknown>>(value)) return [];
  const children = typeof value.type === "function" && value.type.name === "DashboardNavigation" ? (value.type as (p: Record<string, unknown>) => React.ReactNode)(value.props) : value.props.children as React.ReactNode;
  return [value, ...nodes(children)];
}
function text(value: React.ReactNode): string {
  if (Array.isArray(value)) return value.map(text).join(" ");
  if (React.isValidElement<Record<string, unknown>>(value)) return text(value.props.children as React.ReactNode);
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal("React", React);
  mocks.organizer.mockResolvedValue({ id: "creator", name: "Palak" });
  mocks.membership.mockResolvedValue({ role: "ADMIN", adminSlot: "BRIDE", scope: { weddingId: workspace.id } });
  mocks.wedding.mockResolvedValue({ _id: workspace.id, title: workspace.title, brideName: "Palak", groomName: "Rishav", weddingDate: new Date("2028-02-29T00:00:00Z"), createdByUserId: "creator" });
  mocks.roster.mockResolvedValue([{ _id: "member", userId: "creator", role: "ADMIN", adminSlot: "BRIDE", name: "Palak Organizer", emailNormalized: "never-return@example.invalid", passwordHash: "never-return" }]);
  mocks.cookie.mockReturnValue({ value: "session-token" });
});
afterEach(() => vi.unstubAllGlobals());

it.each(["ADMIN", "MANAGER"])("returns a wedding-scoped names/roles-only roster for %s", async role => {
  mocks.membership.mockResolvedValue({ role, adminSlot: role === "ADMIN" ? "BRIDE" : null, scope: { weddingId: workspace.id } });
  const result = await getTeamContext("session-token");
  expect(mocks.roster).toHaveBeenCalledWith({ weddingId: workspace.id });
  expect(result?.workspace?.role).toBe(role);
  expect(result?.team?.members[0]).toEqual({ id: "member", name: "Palak Organizer", role: "ADMIN", adminSlot: "BRIDE", isYou: true });
  expect(JSON.stringify(result)).not.toMatch(/never-return|emailNormalized|passwordHash/);
  expect((await TeamPage()).props.screen).toBe("team");
});
it("denies unauthenticated and no/removed membership access before roster lookup", async () => {
  mocks.organizer.mockResolvedValue(null);
  expect(await getTeamContext(undefined)).toBeNull();
  await expect(TeamPage()).rejects.toThrow("/signin");
  mocks.organizer.mockResolvedValue({ id: "removed", name: "Palak" }); mocks.membership.mockResolvedValue(null);
  expect((await getTeamContext("token"))?.workspace).toBeNull();
  await expect(TeamPage()).rejects.toThrow("/auth-check");
  expect(mocks.roster).not.toHaveBeenCalled();
});
it("fails closed when membership scope changes during resolution", async () => {
  mocks.membership.mockResolvedValueOnce({ scope: { weddingId: "other-wedding" } }).mockResolvedValueOnce({ role: "ADMIN", adminSlot: "BRIDE", scope: { weddingId: workspace.id } });
  await expect(getTeamContext("token")).rejects.toThrow();
  expect(mocks.roster).not.toHaveBeenCalled();
});
it("does not turn lookup failure into an empty roster", async () => {
  mocks.roster.mockRejectedValueOnce(Error("unavailable"));
  await expect(getTeamContext("token")).rejects.toThrow("unavailable");
});
it("bounds Manager results and reports overflow without hiding the Admins", async () => {
  mocks.roster.mockResolvedValue([...team.members.map(member => ({ ...member, _id: member.id, userId: "creator" })), ...Array.from({ length: 51 }, (_, i) => ({ _id: `manager${i}`, userId: `user${i}`, name: `Manager ${i}`, role: "MANAGER", adminSlot: null }))]);
  const result = await getTeamContext("token");
  expect(result?.team?.members).toHaveLength(51); expect(result?.team?.hasMoreManagers).toBe(true);
});
it("distinguishes saved names and joined identities with functional invitation components", () => {
  const tree = TeamContent({ workspace, team }); const content = text(tree);
  expect(content).toContain("Palak Organizer"); expect(content).toContain("Name saved with your wedding");
  expect(content).toContain("Not joined"); expect(content).toContain("An invitation does not create an active membership");
  expect(content).toContain("Pending Invitations"); expect(content).not.toContain("No pending invitations");
  const controls = nodes(tree).filter(node => node.type === "button" || node.type === "input");
  expect(controls.every(node => node.props.disabled === true)).toBe(true);
  expect(nodes(tree).filter(node => typeof node.type === "function" && node.type.name === "InviteForm")).toHaveLength(2);
});
it("shows joined Managers but no administrative controls or invitation details to Managers", () => {
  const tree = TeamContent({ workspace: { ...workspace, role: "MANAGER", adminSlot: null }, team: { ...team, members: [...team.members, { id: "manager", name: "Trusted helper", role: "MANAGER", adminSlot: null, isYou: true }] } });
  expect(text(tree)).toContain("Trusted helper"); expect(text(tree)).toContain("read-only access");
  expect(text(tree)).not.toContain("Pending Invitations"); expect(nodes(tree).some(node => node.type === "input" || node.type === "button")).toBe(false);
});
it("uses one canonical Your Team link in desktop/mobile navigation with correct active state", () => {
  const tree = DashboardScreen({ workspace, name: "Palak", busy: false, onSignOut: vi.fn(), currentPage: "team", children: React.createElement("p", null, "Team content") });
  const links = nodes(tree).filter(node => node.props.href === "/settings/team");
  expect(links).toHaveLength(2); expect(links.every(node => node.props["aria-current"] === "page")).toBe(true);
  expect(nodes(tree).filter(node => node.props.href === "/dashboard").every(node => !node.props["aria-current"])).toBe(true);
  expect(text(tree)).not.toContain("Replay Celebration");
});
