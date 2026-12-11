import { describe, expect, it } from "vitest";
import { paginate } from "../src/lib/paginate";

describe("paginate", () => {
  it("keeps everything on one page when it fits", () => {
    expect(paginate([50, 50, 50], 200)).toEqual([[0, 1, 2]]);
  });
  it("counts the gap between items", () => {
    expect(paginate([100, 100], 205)).toEqual([[0], [1]]);
    expect(paginate([100, 100], 206)).toEqual([[0, 1]]);
  });
  it("starts a new page when the next item won't fit", () => {
    expect(paginate([80, 80, 120, 60], 170)).toEqual([[0, 1], [2], [3]]);
  });
  it("puts an item wider than the room on its own page", () => {
    expect(paginate([300, 40], 200)).toEqual([[0], [1]]);
  });
  it("returns no pages for no items", () => {
    expect(paginate([], 200)).toEqual([]);
  });
});
