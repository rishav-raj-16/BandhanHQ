import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ effect: vi.fn(), checked: vi.fn(), name: vi.fn(), subscribe: vi.fn(), notify: vi.fn(), initialChecked: vi.fn(() => false), workspace: null as unknown, userId: "" }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  let state = 0;
  return { ...actual, useEffect: mocks.effect, useRef: () => ({ current: false }), useState: (initial: unknown) => {
    const index = state++ % 7;
    return [index === 0 ? mocks.initialChecked() : index === 4 ? mocks.workspace : index === 5 ? mocks.userId : initial, index === 0 ? mocks.checked : index === 3 ? mocks.name : vi.fn()];
  } };
});
vi.mock("../../src/components/auth/session-notifications", () => ({ subscribeToLogout: mocks.subscribe, notifyLogout: mocks.notify }));
vi.mock("../../src/components/dashboard/dashboard-experience", () => ({ DashboardExperience: () => null }));
import { SessionCheck } from "../../src/components/auth/session-check";

let onLogout: () => void;
let cleanup: () => void;
const replace = vi.fn();
const fetchMock = vi.fn();
const unsubscribe = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mocks.initialChecked.mockReturnValue(false); mocks.notify.mockReset();
  mocks.workspace = null; mocks.userId = "";
  vi.stubGlobal("React", React);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { location: { replace }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.subscribe.mockImplementation((listener: () => void) => { onLogout = listener; return unsubscribe; });
  fetchMock.mockReset();
});
afterEach(() => { cleanup?.(); vi.unstubAllGlobals(); });

function mount() {
  SessionCheck();
  cleanup = mocks.effect.mock.calls[0][0]();
}

function session(name = "Palak") {
  return { ok: true, status: 200, json: async () => ({ data: { user: { id: name, name } } }) };
}

it("hides success and rechecks the server after another tab logs out", async () => {
  fetchMock.mockResolvedValueOnce(session()).mockResolvedValueOnce({ ok: false, status: 401 });
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  onLogout();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/signin"));
  expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/auth/session", { cache: "no-store", credentials: "same-origin" });
});

it("ignores an older successful response arriving after logout revalidation", async () => {
  let finishOld!: (value: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((resolve) => { finishOld = resolve; })).mockResolvedValueOnce({ ok: false, status: 401 });
  mount();
  onLogout();
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/signin"));
  finishOld({ ok: true, status: 200 });
  await Promise.resolve();
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
});

it("does not restore authenticated UI when revalidation fails", async () => {
  fetchMock.mockResolvedValueOnce(session()).mockRejectedValueOnce(new Error("offline"));
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  onLogout();
  await Promise.resolve();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  expect(replace).not.toHaveBeenCalled();
});

it("updates the welcome identity when history restores a page after switching accounts", async () => {
  fetchMock.mockResolvedValueOnce(session("Palak")).mockResolvedValueOnce(session("Rishav"));
  mount();
  await vi.waitFor(() => expect(mocks.name).toHaveBeenLastCalledWith("Palak"));
  const pageshow = vi.mocked(window.addEventListener).mock.calls.find(([event]) => event === "pageshow")![1] as () => void;
  pageshow();
  expect(mocks.checked).toHaveBeenLastCalledWith(false);
  await vi.waitFor(() => expect(mocks.name).toHaveBeenLastCalledWith("Rishav"));
  expect(mocks.checked).toHaveBeenLastCalledWith(true);
});

it("ignores identity JSON that finishes after a newer session check", async () => {
  let finishOld!: (value: unknown) => void;
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: () => new Promise(resolve => { finishOld = resolve; }) }).mockResolvedValueOnce(session("Rishav"));
  mount();
  await vi.waitFor(() => expect(finishOld).toBeDefined());
  onLogout();
  await vi.waitFor(() => expect(mocks.name).toHaveBeenLastCalledWith("Rishav"));
  finishOld({ data: { user: { name: "Palak" } } });
  await Promise.resolve();
  expect(mocks.name).not.toHaveBeenCalledWith("Palak");
});

it("keeps the welcome screen hidden when the session identity is missing", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: {} }) });
  mount();
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
  await Promise.resolve();
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
  expect(mocks.name).not.toHaveBeenCalled();
});

it("routes a returning member past Welcome after fresh session resolution", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: { user: { id: "palak", name: "Palak" }, workspace: { id: "persisted-wedding" } } }) });
  mount();
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
});

it("routes a workspace visitor without current membership back to onboarding", async () => {
  fetchMock.mockResolvedValueOnce(session());
  SessionCheck({ screen: "dashboard" });
  cleanup = mocks.effect.mock.calls[0][0]();
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/auth-check"));
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
});

it("keeps the initiating tab's landing-page logout destination despite its own broadcast", async () => {
  mocks.initialChecked.mockReturnValue(true);
  fetchMock.mockResolvedValueOnce(session()).mockResolvedValueOnce({ ok: true, status: 200 });
  const tree = SessionCheck();
  cleanup = mocks.effect.mock.calls[0][0]();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  mocks.notify.mockImplementation(() => onLogout());
  await tree.props.children[1].props.children.props.onSignOut();
  expect(replace).toHaveBeenCalledWith("/");
  expect(replace).not.toHaveBeenCalledWith("/signin");
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("checks ordinary focus in the background without hiding the page, but hides it on rejection", async () => {
  let finish!: (response: unknown) => void;
  fetchMock.mockResolvedValueOnce(session()).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  mocks.checked.mockClear();
  const focus = vi.mocked(window.addEventListener).mock.calls.find(([event]) => event === "focus")![1] as () => void;
  focus();
  expect(mocks.checked).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  finish({ ok: false, status: 401 });
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenCalledWith(false));
  expect(replace).toHaveBeenCalledWith("/signin");
});

it("fails closed if a background focus check loses connectivity", async () => {
  fetchMock.mockResolvedValueOnce(session()).mockRejectedValueOnce(new Error("offline"));
  mount();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  const focus = vi.mocked(window.addEventListener).mock.calls.find(([event]) => event === "focus")![1] as () => void;
  focus();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(false));
});

it("unmounts the Dashboard experience while verification blocks, then restores it only after verification", () => {
  mocks.workspace = { id: "wedding", creationCelebrationPending: true };
  mocks.userId = "organizer";
  mocks.initialChecked.mockReturnValue(true);
  const verified = SessionCheck({ screen: "dashboard" }).props.children[1].props.children;
  expect(verified.type.name).toBe("DashboardExperience");
  mocks.initialChecked.mockReturnValue(false);
  const blocked = SessionCheck({ screen: "dashboard" });
  expect(blocked.props.children[1].props.children).toBe(false);
  mocks.initialChecked.mockReturnValue(true);
  const recovered = SessionCheck({ screen: "dashboard" }).props.children[1].props.children;
  expect(recovered.type).toBe(verified.type);
  expect(recovered.key).toBe(verified.key);
});

it("keeps the setup draft component mounted with the same identity during blocked verification", () => {
  mocks.userId = "organizer";
  const submit = vi.fn();
  mocks.initialChecked.mockReturnValue(true);
  const verified = SessionCheck({ screen: "setup", submitWedding: submit }).props.children[1].props.children;
  mocks.initialChecked.mockReturnValue(false);
  const blocked = SessionCheck({ screen: "setup", submitWedding: submit }).props.children[1].props.children;
  expect(blocked.type).toBe(verified.type);
  expect(blocked.props.children.type).toBe(verified.props.children.type);
  expect(blocked.props.children.key).toBe(verified.props.children.key);
});

it("revalidates Team through its private scoped read rather than redirecting members to Dashboard", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: { user: { id: "palak", name: "Palak" }, workspace: { id: "wedding", role: "MANAGER" }, team: { members: [], hasMoreManagers: false } } }) });
  SessionCheck({ screen: "team" });
  cleanup = mocks.effect.mock.calls[0][0]();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(true));
  expect(fetchMock).toHaveBeenCalledWith("/api/v1/team", { cache: "no-store", credentials: "same-origin" });
  expect(replace).not.toHaveBeenCalled();
});

it("blocks Team when roster verification fails and redirects removed members to onboarding", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: { user: { id: "palak", name: "Palak" }, workspace: { id: "wedding" } } }) }).mockResolvedValueOnce(session());
  SessionCheck({ screen: "team" });
  cleanup = mocks.effect.mock.calls[0][0]();
  await vi.waitFor(() => expect(mocks.checked).toHaveBeenLastCalledWith(false));
  expect(mocks.checked).not.toHaveBeenCalledWith(true);
  onLogout();
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/auth-check"));
});
