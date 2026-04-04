import { z } from "zod";

export const createCommentSchema = z.object({
  content: z.unknown().refine((val) => val !== undefined && val !== null, {
    message: "Content is required",
  }),
});

export const updateCommentSchema = z.object({
  content: z.unknown().refine((val) => val !== undefined && val !== null, {
    message: "Content is required",
  }),
});
