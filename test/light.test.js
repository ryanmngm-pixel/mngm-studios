import assert from "node:assert/strict";
import { test } from "node:test";
import { cells, along, find, BAR, BACK, DASH } from "../src/lightPath.js";

// A line as lightTrace.js plots one: down, a 45° bend, across, a bend, down again, on 5×9 px cells
const main = cells([[10, 0], [10, 5], [13, 8], [20, 8], [23, 11], [23, 20]], 5, 9);
const line = { main, ys: Float64Array.from(main, (c) => (c.r + 0.5) * 9) };

test("every cell between the corners is printed once, with its direction's glyph", () => {
  assert.equal(main.length, 1 + 5 + 3 + 7 + 3 + 9);
  assert.equal(main[3].g, BAR);
  assert.equal(main[7].g, BACK);
  assert.equal(main[12].g, DASH);
  for (let i = 1; i < main.length; i++) {
    assert.ok(main[i].s > main[i - 1].s, "distance along the line only grows");
    assert.ok(Math.abs(main[i].c - main[i - 1].c) <= 1 && Math.abs(main[i].r - main[i - 1].r) <= 1, "no gaps");
  }
});

test("the head reaches as far down the line as the page has scrolled", () => {
  assert.equal(along(line, -50), 0); // above the start: not out yet
  assert.equal(along(line, 1e6), main.at(-1).s); // past the end: in the eye
  assert.equal(along(line, 27), (main[2].s + main[3].s) / 2); // halfway between two rows of the first drop
  // reaching a run across takes the whole run at once; the head then glides along it
  const runEnd = main.findLast((c) => c.r === 8);
  assert.equal(along(line, 8.5 * 9), runEnd.s);
  assert.equal(find(main, runEnd.s), main.indexOf(runEnd));
});
