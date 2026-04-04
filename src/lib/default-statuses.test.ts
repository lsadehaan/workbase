import { describe, expect, test } from "vitest";
import { DEFAULT_STATUSES } from "./default-statuses";

describe("DEFAULT_STATUSES", () => {
  test("contains exactly 5 statuses", () => {
    expect(DEFAULT_STATUSES).toHaveLength(5);
  });

  test("statuses are in correct order", () => {
    const names = DEFAULT_STATUSES.map((s) => s.name);
    expect(names).toEqual([
      "Backlog",
      "Todo",
      "In Progress",
      "In Review",
      "Done",
    ]);
  });

  test("positions are sequential starting from 0", () => {
    DEFAULT_STATUSES.forEach((s, i) => {
      expect(s.position).toBe(i);
    });
  });

  test("each status has a valid hex color", () => {
    DEFAULT_STATUSES.forEach((s) => {
      expect(s.color).toMatch(/^#[0-9a-f]{6}$/);
    });
  });
});
