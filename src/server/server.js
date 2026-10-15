/**
 * bentoforge - Studio Server
 * Native, zero-dependency HTTP server for the interactive visual workbench and API.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BentoMatrixSolver } from '../core/matrix_solver.js';
import { ClampEngine } from '../core/clamp_engine.js';
import { AntiSlopLinter } from '../core/linter.js';
import { Scaffolder } from '../core/scaffolder.js';
import { MotionSynthesizer } from '../core/motion_synthesizer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

export function createStudioServer() {
  const solver = new BentoMatrixSolver();
  const clampEngine = new ClampEngine();
  const linter = new AntiSlopLinter();
  const scaffolder = new Scaffolder();
  const motion = new MotionSynthesizer();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    // Enable CORS for flexibility
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // API Routes
    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');

      try {
        if (url.pathname === '/api/solve' && req.method === 'POST') {
          const body = await parseBody(req);
          const cols = body.cols || 3;
          const items = body.items || [];
          const s = new BentoMatrixSolver({ cols, dense: body.dense !== false });
          const result = items.length > 0 ? s.solve(items, cols) : s.synthesize(body.seed || 'bentoforge', 5, cols);
          res.writeHead(200);
          res.end(JSON.stringify(result));
          return;
        }

        if (url.pathname === '/api/clamp' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = clampEngine.calculate(body.text || '', { targetLines: body.targetLines || 2 });
          res.writeHead(200);
          res.end(JSON.stringify(result));
          return;
        }

        if (url.pathname === '/api/lint' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = linter.lintString(body.code || '', body.filename || 'input.jsx');
          res.writeHead(200);
          res.end(JSON.stringify(result));
          return;
        }

        if (url.pathname === '/api/scaffold' && req.method === 'POST') {
          const body = await parseBody(req);
          const reactCode = scaffolder.generateReactComponent(body.solution, body.clampResult);
          const htmlCode = scaffolder.generateHTMLSnippet(body.solution, body.clampResult);
          const gsapCode = motion.generateGSAPScript();
          const cssCode = motion.generateCSSPhysics();

          res.writeHead(200);
          res.end(JSON.stringify({ reactCode, htmlCode, gsapCode, cssCode }));
          return;
        }

        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Endpoint not found' }));
        return;
      } catch (err) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: err.message }));
        return;
      }
    }

    // Static File Serving
    let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    const ext = path.extname(filePath).toLowerCase();

    if (!fs.existsSync(filePath)) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }

    try {
      const data = fs.readFileSync(filePath);
      const contentType = MIME_TYPES[ext] || 'text/html';
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    } catch (e) {
      res.writeHead(500);
      res.end('Server Error');
    }
  });

  return server;
}

export function startStudioServer(options = {}) {
  const port = options.port || 4173;
  const server = createStudioServer();

  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`\n\x1b[1m\x1b[32m✔ bentoforge Studio live at:\x1b[0m \x1b[36mhttp://localhost:${port}\x1b[0m\n`);
      resolve(server);
    });
  });
}
