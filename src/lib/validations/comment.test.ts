import { describe, expect, it } from "vitest";
import { createCommentSchema, updateCommentSchema } from "./comment";

describe("createCommentSchema", () => {
  it("accepts string content", () => {
    const result = createCommentSchema.safeParse({ content: "Hello world" });
    expect(result.success).toBe(true);
  });

  it("accepts JSON object content (rich text)", () => {
    const result = createCommentSchema.safeParse({
      content: { type: "doc", content: [{ type: "paragraph", text: "Hi" }] },
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing content", () => {
    const result = createCommentSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("rejects null content", () => {
    const result = createCommentSchema.safeParse({ content: null });
    expect(result.success).toBe(false);
  });

  it("rejects undefined content", () => {
    const result = createCommentSchema.safeParse({ content: undefined });
    expect(result.success).toBe(false);
  });

  it("accepts number content", () => {
    // z.unknown() accepts anything non-null/undefined
    const result = createCommentSchema.safeParse({ content: 42 });
    expect(result.success).toBe(true);
  });

  it("accepts empty string content", () => {
    const result = createCommentSchema.safeParse({ content: "" });
    expect(result.success).toBe(true);
  });
});

describe("updateCommentSchema", () => {
  it("accepts string content", () => {
    const result = updateCommentSchema.safeParse({ content: "Updated" });
    expect(result.success).toBe(true);
  });

  it("accepts JSON object content", () => {
    const result = updateCommentSchema.safeParse({
      content: { type: "doc", content: [] },
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing content", () => {
    const result = updateCommentSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("rejects null content", () => {
    const result = updateCommentSchema.safeParse({ content: null });
    expect(result.success).toBe(false);
  });
});
