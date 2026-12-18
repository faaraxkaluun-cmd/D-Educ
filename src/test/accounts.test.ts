import { describe, expect, it } from "vitest";
import { loginEmail, LOGIN_DOMAIN } from "@/lib/accounts";

describe("loginEmail", () => {
  it("maps a bare identifier to the internal login e-mail", () => {
    expect(loginEmail(" Amina.Hassan123 ")).toBe(`amina.hassan123@${LOGIN_DOMAIN}`);
  });
  it("keeps a real e-mail unchanged", () => {
    expect(loginEmail("prof@ecole.dj")).toBe("prof@ecole.dj");
  });
});
