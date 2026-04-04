import { describe, expect, test } from "vitest";
import { WorkspaceRole } from "@prisma/client";
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
} from "./workspace";

describe("createWorkspaceSchema", () => {
  test("accepts valid workspace name", () => {
    const result = createWorkspaceSchema.safeParse({ name: "My Team" });
    expect(result.success).toBe(true);
  });

  test("rejects empty name", () => {
    const result = createWorkspaceSchema.safeParse({ name: "" });
    expect(result.success).toBe(false);
  });

  test("rejects name over 100 chars", () => {
    const result = createWorkspaceSchema.safeParse({ name: "a".repeat(101) });
    expect(result.success).toBe(false);
  });

  test("rejects whitespace-only name", () => {
    const result = createWorkspaceSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
  });

  test("rejects punctuation-only name", () => {
    const result = createWorkspaceSchema.safeParse({ name: "!!!" });
    expect(result.success).toBe(false);
  });

  test("trims whitespace from name", () => {
    const result = createWorkspaceSchema.safeParse({ name: "  My Team  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("My Team");
    }
  });
});

describe("inviteMemberSchema", () => {
  test("accepts valid invite", () => {
    const result = inviteMemberSchema.safeParse({
      email: "test@example.com",
      role: WorkspaceRole.MEMBER,
    });
    expect(result.success).toBe(true);
  });

  test("rejects OWNER role", () => {
    const result = inviteMemberSchema.safeParse({
      email: "test@example.com",
      role: WorkspaceRole.OWNER,
    });
    expect(result.success).toBe(false);
  });

  test("rejects invalid email", () => {
    const result = inviteMemberSchema.safeParse({
      email: "not-email",
      role: WorkspaceRole.MEMBER,
    });
    expect(result.success).toBe(false);
  });
});

describe("updateMemberRoleSchema", () => {
  test("accepts ADMIN role", () => {
    const result = updateMemberRoleSchema.safeParse({
      role: WorkspaceRole.ADMIN,
    });
    expect(result.success).toBe(true);
  });

  test("rejects OWNER role", () => {
    const result = updateMemberRoleSchema.safeParse({
      role: WorkspaceRole.OWNER,
    });
    expect(result.success).toBe(false);
  });
});
