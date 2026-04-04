import { describe, expect, it } from "vitest";
import {
  createTaskSchema,
  updateTaskSchema,
  createSubtaskSchema,
  updateSubtaskSchema,
} from "./task";

describe("createTaskSchema", () => {
  it("accepts valid input with required fields", () => {
    const result = createTaskSchema.safeParse({
      title: "My task",
      projectId: "proj_123",
      statusId: "status_456",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("My task");
      expect(result.data.priority).toBe("NONE");
    }
  });

  it("accepts all optional fields", () => {
    const result = createTaskSchema.safeParse({
      title: "Full task",
      projectId: "proj_123",
      statusId: "status_456",
      priority: "HIGH",
      assigneeId: "user_789",
      dueDate: "2026-05-01T00:00:00.000Z",
      description: { type: "doc", content: [] },
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty title", () => {
    const result = createTaskSchema.safeParse({
      title: "",
      projectId: "proj_123",
      statusId: "status_456",
    });
    expect(result.success).toBe(false);
  });

  it("rejects whitespace-only title", () => {
    const result = createTaskSchema.safeParse({
      title: "   ",
      projectId: "proj_123",
      statusId: "status_456",
    });
    expect(result.success).toBe(false);
  });

  it("trims title", () => {
    const result = createTaskSchema.safeParse({
      title: "  My task  ",
      projectId: "proj_123",
      statusId: "status_456",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("My task");
    }
  });

  it("rejects title over 200 chars", () => {
    const result = createTaskSchema.safeParse({
      title: "a".repeat(201),
      projectId: "proj_123",
      statusId: "status_456",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing projectId", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      statusId: "status_456",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing statusId", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      projectId: "proj_123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid priority", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      projectId: "proj_123",
      statusId: "status_456",
      priority: "SUPER_HIGH",
    });
    expect(result.success).toBe(false);
  });

  it("accepts all valid priorities", () => {
    for (const p of ["NONE", "LOW", "MEDIUM", "HIGH", "URGENT"]) {
      const result = createTaskSchema.safeParse({
        title: "Task",
        projectId: "proj_123",
        statusId: "status_456",
        priority: p,
      });
      expect(result.success).toBe(true);
    }
  });

  it("accepts null assigneeId and dueDate", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      projectId: "proj_123",
      statusId: "status_456",
      assigneeId: null,
      dueDate: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid dueDate format", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      projectId: "proj_123",
      statusId: "status_456",
      dueDate: "not-a-date",
    });
    expect(result.success).toBe(false);
  });
});

describe("updateTaskSchema", () => {
  it("accepts empty object (no changes)", () => {
    const result = updateTaskSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts partial updates", () => {
    const result = updateTaskSchema.safeParse({ title: "New title" });
    expect(result.success).toBe(true);
  });

  it("accepts position update", () => {
    const result = updateTaskSchema.safeParse({ position: 3 });
    expect(result.success).toBe(true);
  });

  it("rejects negative position", () => {
    const result = updateTaskSchema.safeParse({ position: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer position", () => {
    const result = updateTaskSchema.safeParse({ position: 1.5 });
    expect(result.success).toBe(false);
  });

  it("accepts null assigneeId to unassign", () => {
    const result = updateTaskSchema.safeParse({ assigneeId: null });
    expect(result.success).toBe(true);
  });

  it("accepts null dueDate to clear", () => {
    const result = updateTaskSchema.safeParse({ dueDate: null });
    expect(result.success).toBe(true);
  });
});

describe("createSubtaskSchema", () => {
  it("accepts valid title", () => {
    const result = createSubtaskSchema.safeParse({ title: "Sub task" });
    expect(result.success).toBe(true);
  });

  it("rejects empty title", () => {
    const result = createSubtaskSchema.safeParse({ title: "" });
    expect(result.success).toBe(false);
  });

  it("trims title", () => {
    const result = createSubtaskSchema.safeParse({ title: "  spaced  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("spaced");
    }
  });

  it("rejects title over 200 chars", () => {
    const result = createSubtaskSchema.safeParse({ title: "b".repeat(201) });
    expect(result.success).toBe(false);
  });
});

describe("updateSubtaskSchema", () => {
  it("accepts empty object", () => {
    const result = updateSubtaskSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts title update", () => {
    const result = updateSubtaskSchema.safeParse({ title: "Updated" });
    expect(result.success).toBe(true);
  });

  it("accepts completed toggle", () => {
    const result = updateSubtaskSchema.safeParse({ completed: true });
    expect(result.success).toBe(true);
  });

  it("accepts both title and completed", () => {
    const result = updateSubtaskSchema.safeParse({
      title: "Done",
      completed: true,
    });
    expect(result.success).toBe(true);
  });

  it("rejects non-boolean completed", () => {
    const result = updateSubtaskSchema.safeParse({ completed: "yes" });
    expect(result.success).toBe(false);
  });
});
