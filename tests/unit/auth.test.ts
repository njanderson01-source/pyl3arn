import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/server/auth/password";
import { csrfMatches } from "@/lib/server/auth/session";

describe("password hashing (scrypt)", () => {
  it("hashes with a random salt and verifies", async () => {
    const h1 = await hashPassword("hunter2 is weak");
    const h2 = await hashPassword("hunter2 is weak");
    expect(h1).toMatch(/^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(h1).not.toBe(h2);
    expect(await verifyPassword("hunter2 is weak", h1)).toBe(true);
    expect(await verifyPassword("hunter2 is Weak", h1)).toBe(false);
  });
  it("rejects malformed or missing hashes", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "plain")).toBe(false);
    expect(await verifyPassword("x", "scrypt$99999999$8$1$AA==$AA==")).toBe(false);
  });
  it("normalises unicode so visually identical passwords match", async () => {
    const h = await hashPassword("caf\u00e9-password");
    expect(await verifyPassword("cafe\u0301-password", h)).toBe(true);
  });
});

describe("csrfMatches", () => {
  it("constant-time compare", () => {
    expect(csrfMatches("abc", "abc")).toBe(true);
    expect(csrfMatches("abc", "abd")).toBe(false);
    expect(csrfMatches("abc", null)).toBe(false);
    expect(csrfMatches("abc", "abcd")).toBe(false);
  });
});
