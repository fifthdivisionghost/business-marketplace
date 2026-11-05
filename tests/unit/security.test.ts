import { afterEach, expect, test, vi } from "vitest";
import { adminEnabled, authOrigin } from "../../src/server/auth.ts";
import { allowedMutation, readJson } from "../../src/server/security.ts";

afterEach(() => vi.unstubAllEnvs());

test("rejects insecure external origins and accepts explicitly local HTTP", () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://marketplace.example.test");
  expect(() => authOrigin()).toThrow("Use HTTPS outside loopback");
  vi.stubEnv("BETTER_AUTH_URL", "http://127.0.0.1:3000");
  expect(authOrigin().origin).toBe("http://127.0.0.1:3000");
  vi.stubEnv("APP_LOCAL_ADMIN", "false");
  expect(adminEnabled()).toBe(false);
  vi.stubEnv("APP_LOCAL_ADMIN", "true");
  expect(adminEnabled()).toBe(true);
  vi.stubEnv("BETTER_AUTH_URL", "https://marketplace.example.test");
  expect(adminEnabled()).toBe(false);
});

test("requires the exact origin and custom header with compatible Fetch Metadata", () => {
  vi.stubEnv("BETTER_AUTH_URL", "http://127.0.0.1:3000");
  const headers = { origin: "http://127.0.0.1:3000", "x-marketplace-csrf": "1" };
  const request = (extra: object) => new Request("http://127.0.0.1:3000/api/auth/verify-link", {
    method: "POST", headers: { ...headers, ...extra },
  });
  expect(allowedMutation(request({}))).toBe(true);
  expect(allowedMutation(request({ "sec-fetch-site": "same-site" }))).toBe(false);
  expect(allowedMutation(request({ origin: "http://localhost:3000" }))).toBe(false);
});

test("rejects unsupported, malformed and oversized JSON before authorization", async () => {
  const request = (body: string, contentType = "application/json") => new Request("http://127.0.0.1", {
    method: "POST", headers: { "content-type": contentType }, body,
  });
  expect(await readJson(request('{"field":"value"}'))).toEqual({ value: { field: "value" } });
  expect(await readJson(request("{"))).toHaveProperty("status", 400);
  expect(await readJson(request("x".repeat(4097)))).toHaveProperty("status", 413);
  expect(await readJson(request("{}", "text/plain"))).toHaveProperty("status", 415);
});
