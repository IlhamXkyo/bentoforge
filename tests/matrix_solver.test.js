import test from 'node:test';
import assert from 'node:assert';
import { BentoMatrixSolver } from '../src/core/matrix_solver.js';

test('BentoMatrixSolver solves 3-column layout with 0 voids', () => {
  const solver = new BentoMatrixSolver({ cols: 3, dense: true });
  const items = [
    { id: 'c1', role: 'hero' },    // 2x2
    { id: 'c2', role: 'tall' },    // 1x2
    { id: 'c3', role: 'compact' }, // 1x1
    { id: 'c4', role: 'wide' }     // 2x1
  ];

  const solution = solver.solve(items, 3);
  assert.strictEqual(solution.cols, 3);
  assert.strictEqual(solution.voidCount, 0, 'Must have zero voids');
  assert.strictEqual(solution.isGapless, true);
  assert.strictEqual(solution.densityScore, 100);
});

test('BentoMatrixSolver procedural synthesis generates gapless matrix across multiple seeds', () => {
  const solver = new BentoMatrixSolver({ cols: 3, dense: true });
  const seeds = ['alpha', 'beta', 'awwwards', 'bentoforge-99'];

  for (const s of seeds) {
    const solution = solver.synthesize(s, 5, 3);
    assert.strictEqual(solution.voidCount, 0, `Seed ${s} must leave zero voids`);
    assert.strictEqual(solution.isGapless, true);
    assert.ok(solution.placements.length >= 5);
  }
});
