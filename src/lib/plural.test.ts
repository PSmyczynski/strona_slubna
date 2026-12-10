import { describe, it, expect } from "vitest";
import { plural } from "./plural";

describe("plural", () => {
  it.each([[0, "m"], [1, "o"], [2, "f"], [4, "f"], [5, "m"], [12, "m"], [14, "m"], [22, "f"], [112, "m"], [-1, "o"]])("%i -> %s", (n, w) => {
    expect(plural(n, "o", "f", "m")).toBe(w);
  });
});
