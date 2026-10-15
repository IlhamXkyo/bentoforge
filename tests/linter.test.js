import test from 'node:test';
import assert from 'node:assert';
import { AntiSlopLinter } from '../src/core/linter.js';

test('AntiSlopLinter flags cheap meta labels and assistant violet defaults', () => {
  const linter = new AntiSlopLinter();
  const badSnippet = `
    <div class="max-w-md">
      <span class="rounded-full uppercase">SECTION 01</span>
      <h1 class="bg-gradient-to-r from-indigo-500 to-purple-600">AI Title</h1>
    </div>
  `;

  const report = linter.lintString(badSnippet, 'BadHero.jsx');
  assert.strictEqual(report.passed, false);
  assert.ok(report.issues.some((i) => i.ruleId === 'no-meta-labels'));
  assert.ok(report.issues.some((i) => i.ruleId === 'no-ai-violet-palette'));
  assert.ok(report.score < 80);
});

test('AntiSlopLinter approves clean, well-spaced bento component', () => {
  const linter = new AntiSlopLinter();
  const cleanSnippet = `
    <section class="max-w-6xl mx-auto py-24">
      <h2 class="text-5xl font-bold tracking-tight text-white leading-tight">
        Engineered Layout Architecture
      </h2>
      <div class="grid grid-cols-3 gap-6 grid-flow-dense">
        <div class="col-span-2 bg-neutral-900 p-6 rounded-2xl">Card A</div>
        <div class="col-span-1 bg-neutral-900 p-6 rounded-2xl">Card B</div>
      </div>
    </section>
  `;

  const report = linter.lintString(cleanSnippet, 'CleanBento.jsx');
  assert.strictEqual(report.passed, true);
  assert.strictEqual(report.failCount, 0);
  assert.strictEqual(report.score, 100);
});
