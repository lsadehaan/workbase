import { describe, expect, test } from "vitest";
import { generateSlug } from "./slug";

describe("generateSlug", () => {
  test("converts name to lowercase kebab-case", () => {
    expect(generateSlug("My Team")).toBe("my-team");
  });

  test("handles special characters", () => {
    expect(generateSlug("Café & Co.")).toBe("caf-co");
  });

  test("trims whitespace", () => {
    expect(generateSlug("  spaced  ")).toBe("spaced");
  });

  test("collapses multiple spaces and dashes", () => {
    expect(generateSlug("too   many   spaces")).toBe("too-many-spaces");
  });

  test("truncates to 48 characters", () => {
    const long = "a".repeat(100);
    expect(generateSlug(long).length).toBeLessThanOrEqual(48);
  });

  test("handles underscores", () => {
    expect(generateSlug("my_team_name")).toBe("my-team-name");
  });
});
