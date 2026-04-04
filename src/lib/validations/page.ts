import { z } from "zod";

export const createPageSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  projectId: z.string().min(1),
  parentId: z.string().nullish(),
  icon: z.string().max(10).nullish(),
});

export const updatePageSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.unknown().optional(),
  icon: z.string().max(10).nullish(),
  coverUrl: z.string().url().nullish(),
  parentId: z.string().nullish(),
  position: z.number().int().min(0).optional(),
});
