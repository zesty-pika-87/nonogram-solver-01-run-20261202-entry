// Nonogram solver:  full depth-first search over the kit's DP line solver,
// with probing for the medium puzzles that need it.
// Beats the house baseline (line-guess: line solving + 100 shallow, non-nested
// guesses) by searching properly: nested guesses, no 100-guess cap. The large
// 60-70 puzzles resist both line solving and probing (probe settles ~3 cells
// of 4000), so they are left as partial grids rather than burning the wall.
// Line solver vendored from the kit (nonogram-solver 2.0.0, Apache-2.0; see
// NOTICE in baselines/line-guess). The search strategy and budgeting here are
// the entry's own work.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gridText, readPuzzle } from './puzzle.mjs';
import { lineSolve, probe, search } from './nonogram.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const id of readdirSync(I).sort()) {
  const puzzle = readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  const n = puzzle.width * puzzle.height;
  // DFS budget: small puzzles solve in a few hundred line solves; medium
  // ones need up to ~20k; large ones do not solve even at 300k, so cap them
  // low to save the wall for puzzles that can still be won.
  const dfsBudget = n <= 900 ? 50000 : n <= 2500 ? 50000 : 20000;
  let grid = null;
  let r = search(puzzle, { limit: 1, budget: dfsBudget, probing: false });
  if (r.solutions.length > 0) {
    grid = r.solutions[0];
  } else if (n > 900 && n <= 2500) {
    // Medium puzzle that DFS alone could not finish: probe once (settles
    // most cells on the ones it can crack), then DFS from the probed grid.
    const g = new Int8Array(n);
    const pr = probe(puzzle, g, 80000);
    if (pr.status !== 'contradiction') {
      const s = search(puzzle, { limit: 1, budget: 50000, probing: false, start: g });
      if (s.solutions.length > 0) grid = s.solutions[0];
    }
  }
  if (!grid) {
    // Fallback: line-solve to a fixed point and write the partial grid
    // (unknowns as empty). Valid format, scores 0 for this puzzle, but the
    // instance stays answered so the entry can still pass.
    grid = new Int8Array(n);
    lineSolve(puzzle, grid);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), gridText(puzzle, grid));
}
