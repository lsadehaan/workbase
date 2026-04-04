import { describe, expect, test } from "vitest";
import {
  createProjectSchema,
  createStatusSchema,
  createLabelSchema,
  updateProjectSchema,
} from "./project";

describe("createProjectSchema", () => {
  test("accepts valid project data", () => {
    const result = createProjectSchema.safeParse({
      name: "Sprint 1",
      workspaceId: "ws-1",
    });
    expect(result.success).toBe(true);
  });

  test("accepts with optional fields", () => {
    const result = createProjectSchema.safeParse({
      name: "Sprint 1",
      description: "First sprint",
      icon: "🚀",
      workspaceId: "ws-1",
    });
    expect(result.success).toBe(true);
  });

  test("rejects empty name", () => {
    const result = createProjectSchema.safeParse({
      name: "",
      workspaceId: "ws-1",
    });
    expect(result.success).toBe(false);
  });

  test("rejects missing workspaceId", () => {
    const result = createProjectSchema.safeParse({ name: "Sprint 1" });
    expect(result.success).toBe(false);
  });

  test("trims name whitespace", () => {
    const result = createProjectSchema.safeParse({
      name: "  Sprint 1  ",
      workspaceId: "ws-1",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Sprint 1");
    }
  });
});

describe("updateProjectSchema", () => {
  test("accepts partial update", () => {
    const result = updateProjectSchema.safeParse({ name: "Updated" });
    expect(result.success).toBe(true);
  });

  test("accepts empty object", () => {
    const result = updateProjectSchema.safeParse({});
    expect(result.success).toBe(true);
  });
});

describe("createStatusSchema", () => {
  test("accepts valid status", () => {
    const result = createStatusSchema.safeParse({
      name: "In Progress",
      color: "#fbbf24",
      position: 2,
    });
    expect(result.success).toBe(true);
  });

  test("rejects negative position", () => {
    const result = createStatusSchema.safeParse({
      name: "Test",
      color: "#000",
      position: -1,
    });
    expect(result.success).toBe(false);
  });
});

describe("createLabelSchema", () => {
  test("accepts valid label", () => {
    const result = createLabelSchema.safeParse({
      name: "Bug",
      color: "#ef4444",
      projectId: "proj-1",
    });
    expect(result.success).toBe(true);
  });

  test("rejects missing projectId", () => {
    const result = createLabelSchema.safeParse({
      name: "Bug",
      color: "#ef4444",
    });
    expect(result.success).toBe(false);
  });
});
