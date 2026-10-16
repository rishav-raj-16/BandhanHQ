import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw Error(path); } }));
import RetiredPreview from "../../src/app/dashboard/celebration-preview/page";
it("retires the temporary review UI to the independently protected canonical Dashboard", () => {
  expect(() => RetiredPreview()).toThrow("/dashboard");
});
