import { describe, expect, it } from "vitest";
import { canEditSettings } from "./permissions";

describe("canEditSettings", () => {
  it("OWNER y MANAGER editan", () => {
    expect(canEditSettings("OWNER")).toBe(true);
    expect(canEditSettings("MANAGER")).toBe(true);
  });
  it("HOST solo lee", () => {
    expect(canEditSettings("HOST")).toBe(false);
  });
  it("el superadmin edita aunque no sea miembro", () => {
    expect(canEditSettings(null, true)).toBe(true);
  });
  it("sin rol no edita", () => {
    expect(canEditSettings(undefined)).toBe(false);
  });
});
