import bcrypt from "bcryptjs";
import { describe, expect, test, vi, beforeEach } from "vitest";
import { Prisma } from "@prisma/client";

const mockCreate = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      create: (...args: unknown[]) => mockCreate(...args),
    },
  },
}));

const { POST } = await import("./route");

function makeRequest(body: unknown) {
  return new Request("http://localhost:3000/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 201 for valid registration", async () => {
    mockCreate.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      createdAt: new Date(),
    });

    const res = await POST(
      makeRequest({
        name: "Test User",
        email: "test@example.com",
        password: "password123",
        confirmPassword: "password123",
      }),
    );

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.email).toBe("test@example.com");
    expect(data.name).toBe("Test User");
  });

  test("normalizes email to lowercase", async () => {
    mockCreate.mockResolvedValue({
      id: "user-1",
      name: "Test",
      email: "test@example.com",
      createdAt: new Date(),
    });

    await POST(
      makeRequest({
        name: "Test",
        email: "Test@Example.COM",
        password: "password123",
        confirmPassword: "password123",
      }),
    );

    const createCall = mockCreate.mock.calls[0][0];
    expect(createCall.data.email).toBe("test@example.com");
  });

  test("hashes the password before storing", async () => {
    mockCreate.mockResolvedValue({
      id: "user-1",
      name: "Test",
      email: "test@example.com",
      createdAt: new Date(),
    });

    await POST(
      makeRequest({
        name: "Test",
        email: "test@example.com",
        password: "password123",
        confirmPassword: "password123",
      }),
    );

    const createCall = mockCreate.mock.calls[0][0];
    expect(createCall.data.passwordHash).not.toBe("password123");
    const isValid = await bcrypt.compare(
      "password123",
      createCall.data.passwordHash,
    );
    expect(isValid).toBe(true);
  });

  test("returns 409 for duplicate email via P2002", async () => {
    mockCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint", {
        code: "P2002",
        clientVersion: "6.0.0",
      }),
    );

    const res = await POST(
      makeRequest({
        name: "Test",
        email: "taken@example.com",
        password: "password123",
        confirmPassword: "password123",
      }),
    );

    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data.error).toBe("Email already registered");
  });

  test("returns 400 for invalid data", async () => {
    const res = await POST(
      makeRequest({
        name: "",
        email: "bad",
        password: "short",
        confirmPassword: "short",
      }),
    );

    expect(res.status).toBe(400);
  });

  test("returns 400 for mismatched passwords", async () => {
    const res = await POST(
      makeRequest({
        name: "Test",
        email: "test@example.com",
        password: "password123",
        confirmPassword: "password456",
      }),
    );

    expect(res.status).toBe(400);
  });

  test("returns 400 for malformed JSON", async () => {
    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not valid json{",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
