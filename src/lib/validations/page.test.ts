import { describe, expect, it } from "vitest";
import { createPageSchema, updatePageSchema } from "./page";

describe("createPageSchema", () => {
  it("accepts valid input with required fields", () => {
    const result = createPageSchema.safeParse({
      title: "Getting Started",
      projectId: "proj_123",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Getting Started");
    }
  });

  it("accepts optional parentId and icon", () => {
    const result = createPageSchema.safeParse({
      title: "Child Page",
      projectId: "proj_123",
      parentId: "page_456",
      icon: "📝",
    });
    expect(result.success).toBe(true);
  });

  it("trims title", () => {
    const result = createPageSchema.safeParse({
      title: "  Spaced Title  ",
      projectId: "proj_123",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Spaced Title");
    }
  });

  it("rejects empty title", () => {
    const result = createPageSchema.safeParse({
      title: "",
      projectId: "proj_123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects whitespace-only title", () => {
    const result = createPageSchema.safeParse({
      title: "   ",
      projectId: "proj_123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects title over 200 chars", () => {
    const result = createPageSchema.safeParse({
      title: "a".repeat(201),
      projectId: "proj_123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing projectId", () => {
    const result = createPageSchema.safeParse({
      title: "Page",
    });
    expect(result.success).toBe(false);
  });

  it("accepts null parentId", () => {
    const result = createPageSchema.safeParse({
      title: "Root Page",
      projectId: "proj_123",
      parentId: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects icon over 10 chars", () => {
    const result = createPageSchema.safeParse({
      title: "Page",
      projectId: "proj_123",
      icon: "a".repeat(11),
    });
    expect(result.success).toBe(false);
  });
});

describe("updatePageSchema", () => {
  it("accepts empty object (no changes)", () => {
    const result = updatePageSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts title update", () => {
    const result = updatePageSchema.safeParse({ title: "New Title" });
    expect(result.success).toBe(true);
  });

  it("accepts content update (JSON)", () => {
    const result = updatePageSchema.safeParse({
      content: { type: "doc", content: [] },
    });
    expect(result.success).toBe(true);
  });

  it("accepts position update", () => {
    const result = updatePageSchema.safeParse({ position: 3 });
    expect(result.success).toBe(true);
  });

  it("rejects negative position", () => {
    const result = updatePageSchema.safeParse({ position: -1 });
    expect(result.success).toBe(false);
  });

  it("accepts null parentId (move to root)", () => {
    const result = updatePageSchema.safeParse({ parentId: null });
    expect(result.success).toBe(true);
  });

  it("accepts null icon (remove icon)", () => {
    const result = updatePageSchema.safeParse({ icon: null });
    expect(result.success).toBe(true);
  });

  it("rejects invalid coverUrl", () => {
    const result = updatePageSchema.safeParse({ coverUrl: "not-a-url" });
    expect(result.success).toBe(false);
  });

  it("accepts valid coverUrl", () => {
    const result = updatePageSchema.safeParse({
      coverUrl: "https://example.com/cover.jpg",
    });
    expect(result.success).toBe(true);
  });
});
