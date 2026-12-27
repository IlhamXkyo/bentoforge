import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createStudioServer, resolvePublicFile } from '../src/server/server.js';
import { BentoMatrixSolver } from '../src/core/matrix_solver.js';
import { Scaffolder } from '../src/core/scaffolder.js';
import { ClampEngine } from '../src/core/clamp_engine.js';

function request(port, reqPath, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: reqPath, ...options }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

test('resolvePublicFile blocks path traversal attempts', () => {
  assert.equal(resolvePublicFile('/../../package.json'), null);
  assert.equal(resolvePublicFile('/%2e%2e/%2e%2e/package.json'), null);
  assert.equal(resolvePublicFile('/index.html\0.png'), null);
  assert.ok(resolvePublicFile('/').endsWith('index.html'));
});

test('Studio server enforces traversal block, strict CORS, and 400 on invalid JSON', async () => {
  const server = createStudioServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    const trav = await request(port, '/../../package.json');
    assert.ok(trav.status === 403 || trav.status === 404, `Expected 403/404, got ${trav.status}`);

    const encTrav = await request(port, '/%2e%2e/%2e%2e/package.json');
    assert.equal(encTrav.status, 403);

    const badCors = await request(port, '/api/lint', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '<div></div>' })
    });
    assert.equal(badCors.headers['access-control-allow-origin'], undefined);

    const badJson = await request(port, '/api/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json'
    });
    assert.equal(badJson.status, 400);

    const okCors = await request(port, '/api/clamp', {
      method: 'POST',
      headers: { Origin: 'http://127.0.0.1:4173', 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Clean grid' })
    });
    assert.equal(okCors.status, 200);
    assert.equal(okCors.headers['access-control-allow-origin'], 'http://127.0.0.1:4173');
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('BentoMatrixSolver keeps placements rectangular and avoids extreme row spans', () => {
  const solver = new BentoMatrixSolver({ cols: 3, dense: true });
  const solution = solver.synthesize('bentoforge', 5, 3);
  for (const p of solution.placements) {
    assert.ok(p.rowSpan <= 2, `Unexpected rowSpan ${p.rowSpan} for ${p.id}`);
    assert.ok(p.colSpan >= 1 && p.colSpan <= 3);
  }
  const seen = new Map();
  for (let r = 0; r < solution.matrix.length; r++) {
    for (let c = 0; c < solution.cols; c++) {
      const id = solution.matrix[r][c];
      if (!id) continue;
      if (!seen.has(id)) seen.set(id, []);
      seen.get(id).push([r, c]);
    }
  }
  for (const [id, cells] of seen.entries()) {
    const rows = cells.map(([r]) => r);
    const cols = cells.map(([, c]) => c);
    const h = Math.max(...rows) - Math.min(...rows) + 1;
    const w = Math.max(...cols) - Math.min(...cols) + 1;
    assert.equal(cells.length, h * w, `Placement ${id} is not rectangular`);
  }
});

test('Scaffolder escapes untrusted markup in headline and card fields', () => {
  const solver = new BentoMatrixSolver({ cols: 3, dense: true });
  const sol = solver.solve([{ id: 'x', title: '<script>alert(1)</script>', description: '{bad}', role: 'compact' }], 3);
  const clamp = new ClampEngine().calculate('<img src=x onerror=alert(1)>');
  const jsx = new Scaffolder().generateReactComponent(sol, clamp);
  assert.ok(!jsx.includes('<script>'));
  assert.ok(!jsx.includes('<img '));
  assert.ok(jsx.includes('&lt;script&gt;'));
  assert.ok(!jsx.includes('>01</span>'));
});
