import { expect, test, vi } from "vitest";
import type { Session } from "next-auth";

const mockAuth = vi.fn<() => Promise<Session | null>>();
vi.mock("@/lib/auth", () => ({
  auth: (...args: unknown[]) => mockAuth(...(args as [])),
}));

class RedirectError extends Error {
  url: string;
  constructor(url: string) {
    super(`NEXT_REDIRECT: ${url}`);
    this.url = url;
  }
}

const mockRedirect = vi.fn<(url: string) => never>().mockImplementation((url: string) => {
  throw new RedirectError(url);
});
vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

import Home from "./page";

test("redirects unauthenticated users to /login", async () => {
  mockAuth.mockResolvedValue(null);
  await expect(Home()).rejects.toThrow("NEXT_REDIRECT: /login");
  expect(mockRedirect).toHaveBeenCalledWith("/login");
});

test("redirects authenticated users to /w", async () => {
  mockAuth.mockResolvedValue({
    user: { id: "1", name: "Test", email: "test@test.com" },
    expires: new Date(Date.now() + 86400000).toISOString(),
  });
  await expect(Home()).rejects.toThrow("NEXT_REDIRECT: /w");
  expect(mockRedirect).toHaveBeenCalledWith("/w");
});
