import { z } from "zod";
import { Priority } from "@prisma/client";

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  projectId: z.string().min(1),
  statusId: z.string().min(1),
  priority: z.nativeEnum(Priority).default(Priority.NONE),
  assigneeId: z.string().nullish(),
  dueDate: z.string().datetime().nullish(),
  description: z.unknown().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  statusId: z.string().min(1).optional(),
  priority: z.nativeEnum(Priority).optional(),
  assigneeId: z.string().nullish(),
  cycleId: z.string().nullish(),
  dueDate: z.string().datetime().nullish(),
  description: z.unknown().optional(),
  position: z.number().int().min(0).optional(),
});

export const createSubtaskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
});

export const updateSubtaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  completed: z.boolean().optional(),
});
