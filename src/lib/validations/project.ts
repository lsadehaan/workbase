import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().max(1000).optional(),
  icon: z.string().max(10).optional(),
  workspaceId: z.string().min(1, "Workspace ID is required"),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).optional(),
  description: z.string().max(1000).optional(),
  icon: z.string().max(10).optional(),
  color: z.string().max(20).optional(),
});

export const createStatusSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
  color: z.string().min(1).max(20),
  position: z.number().int().min(0),
});

export const updateStatusSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  color: z.string().min(1).max(20).optional(),
  position: z.number().int().min(0).optional(),
});

export const createLabelSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
  color: z.string().min(1).max(20),
  projectId: z.string().min(1, "Project ID is required"),
});

export const updateLabelSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  color: z.string().min(1).max(20).optional(),
});
