import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeLogString, sanitizeLogValue } from "../src/utils/logger.js";

describe("Sanitized Application Logger", () => {
  it("menyembunyikan Bearer token dan password koneksi database pada string log", () => {
    const raw =
      "Authorization Bearer eyJhbGciOiJIUzI1NiJ9.abc.def gagal ke postgresql://sita:rahasia123@db.supabase.co:5432/postgres";
    const sanitized = sanitizeLogString(raw);

    assert.equal(sanitized.includes("eyJhbGciOiJIUzI1NiJ9"), false);
    assert.equal(sanitized.includes("rahasia123"), false);
    assert.match(sanitized, /Bearer \[REDACTED\]/);
    assert.match(sanitized, /postgresql:\/\/sita:\[REDACTED\]@db\.supabase\.co:5432\/postgres/);
  });

  it("menyembunyikan field sensitif pada objek context log", () => {
    const sanitized = sanitizeLogValue({
      method: "POST",
      path: "/auth/login",
      password: "Password123!",
      token: "secret-jwt",
      nested: {
        jwtSecret: "super-secret",
        statusCode: 401,
      },
    }) as Record<string, unknown>;

    assert.equal(sanitized.method, "POST");
    assert.equal(sanitized.password, "[REDACTED]");
    assert.equal(sanitized.token, "[REDACTED]");
    assert.deepEqual(sanitized.nested, {
      jwtSecret: "[REDACTED]",
      statusCode: 401,
    });
  });
});
