import { describe, expect, it } from "vitest";
import { prefillFromQuery } from "./quick-search";

describe("prefillFromQuery", () => {
  it("detecta email, teléfono o nombre", () => {
    expect(prefillFromQuery(" ana@x.es ")).toEqual({ email: "ana@x.es" });
    expect(prefillFromQuery("+34 600 11 22 33")).toEqual({ phone: "+34 600 11 22 33" });
    expect(prefillFromQuery("Ana María García")).toEqual({ firstName: "Ana", lastName: "María García" });
    expect(prefillFromQuery("Ana")).toEqual({ firstName: "Ana", lastName: undefined });
    expect(prefillFromQuery("  ")).toEqual({});
  });
});
