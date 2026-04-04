import { describe, expect, test, vi, beforeEach } from "vitest";
import { WorkspaceRole } from "@prisma/client";

const mockAuth = vi.fn();
const mockFindMany = vi.fn();
const mockFindUnique = vi.fn();
const mockCreate = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    workspace: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      create: (...args: unknown[]) => mockCreate(...args),
    },
  },
}));

const { GET, POST } = await import("./route");

describe("GET /api/workspaces", () => {
  beforeEach(() => vi.clearAllMocks());

  test("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  test("returns workspaces the user belongs to", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockFindMany.mockResolvedValue([
      {
        id: "ws-1",
        name: "Team",
        slug: "team",
        logoUrl: null,
        createdAt: new Date(),
        members: [{ role: WorkspaceRole.OWNER }],
        _count: { members: 2 },
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveLength(1);
    expect(data[0].slug).toBe("team");
    expect(data[0].role).toBe("OWNER");
  });
});

describe("POST /api/workspaces", () => {
  beforeEach(() => vi.clearAllMocks());

  test("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const req = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "My Team" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  test("creates workspace and returns 201", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockFindUnique.mockResolvedValue(null); // slug not taken
    mockCreate.mockResolvedValue({
      id: "ws-1",
      name: "My Team",
      slug: "my-team",
      createdAt: new Date(),
      members: [{ role: WorkspaceRole.OWNER }],
    });

    const req = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "My Team" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.name).toBe("My Team");
    expect(data.role).toBe("OWNER");
  });

  test("returns 400 for empty name", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    const req = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
