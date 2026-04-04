import { z } from "zod";
import { WorkspaceRole } from "@prisma/client";

const nameField = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(100)
  .regex(/[a-zA-Z0-9]/, "Name must contain at least one alphanumeric character");

export const createWorkspaceSchema = z.object({
  name: nameField,
});

export const updateWorkspaceSchema = z.object({
  name: nameField,
});

export const inviteMemberSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.nativeEnum(WorkspaceRole).refine(
    (role) => role !== WorkspaceRole.OWNER,
    { message: "Cannot invite as Owner" },
  ),
});

export const updateMemberRoleSchema = z.object({
  role: z.nativeEnum(WorkspaceRole).refine(
    (role) => role !== WorkspaceRole.OWNER,
    { message: "Cannot assign Owner role" },
  ),
});
