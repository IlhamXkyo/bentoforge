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

const MAX_BODY_BYTES = 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
  'http://localhost',
  'http://127.0.0.1'
]);

function isAllowedOrigin(origin) {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return ALLOWED_ORIGINS.has(`${parsed.protocol}//${parsed.hostname}`);
  } catch {
    return false;
  }
}

export function resolvePublicFile(pathname, publicDir = PUBLIC_DIR) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname || '/');
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;

  const relPath = decoded === '/' ? 'index.html' : decoded.replace(/^[/\\]+/, '');
  const rootResolved = path.resolve(publicDir);
  const candidate = path.resolve(rootResolved, relPath);

  if (candidate !== rootResolved && !candidate.startsWith(rootResolved + path.sep)) {
    return null;
  }
  return candidate;
}

class PayloadError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        req.destroy();
        reject(new PayloadError('Request body too large (max 1MB)', 413));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      const body = Buffer.concat(chunks).toString('utf-8');
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new PayloadError('Invalid JSON payload', 400));
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

export function createStudioServer() {
  const clampEngine = new ClampEngine();
  const linter = new AntiSlopLinter();
  const scaffolder = new Scaffolder();
  const motion = new MotionSynthesizer();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

    const origin = req.headers.origin;
    if (isAllowedOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(isAllowedOrigin(origin) ? 204 : 403);
      res.end();
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');

      try {
        if (url.pathname === '/api/solve' && req.method === 'POST') {
          const body = await parseBody(req);
          const cols = Math.max(1, Math.min(12, Number.parseInt(body.cols, 10) || 3));
          const items = Array.isArray(body.items) ? body.items : [];
          const s = new BentoMatrixSolver({ cols, dense: body.dense !== false });
          const result = items.length > 0 ? s.solve(items, cols) : s.synthesize(body.seed || 'bentoforge', 5, cols);
          res.writeHead(200);
          res.end(JSON.stringify(result));
          return;
        }

        if (url.pathname === '/api/clamp' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = clampEngine.calculate(String(body.text || ''), { targetLines: Number(body.targetLines) || 2 });
          res.writeHead(200);
          res.end(JSON.stringify(result));
          return;
        }

        if (url.pathname === '/api/lint' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = linter.lintString(String(body.code || ''), String(body.filename || 'input.jsx'));
          res.writeHead(200);
          res.end(JSON.stringify(result));
          return;
        }

        if (url.pathname === '/api/scaffold' && req.method === 'POST') {
          const body = await parseBody(req);
          const solution = body.solution || new BentoMatrixSolver().synthesize('bentoforge', 5, 3);
          const clampResult = body.clampResult || clampEngine.calculate('Deterministic layouts with zero AI slop');
          const reactCode = scaffolder.generateReactComponent(solution, clampResult);
          const htmlCode = scaffolder.generateHTMLSnippet(solution, clampResult);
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
        const status = err instanceof PayloadError ? err.statusCode : 500;
        res.writeHead(status);
        res.end(JSON.stringify({ error: err.message }));
        return;
      }
    }

    const rawPathname = (req.url || '/').split('?')[0];
    const filePath = resolvePublicFile(rawPathname, PUBLIC_DIR);
    if (!filePath) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    try {
      const data = fs.readFileSync(filePath);
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    } catch {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Server Error');
    }
  });

  return server;
}

export function startStudioServer(options = {}) {
  const port = options.port || 4173;
  const host = options.host || '127.0.0.1';
  const server = createStudioServer();

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      console.log(`\n\x1b[1m\x1b[32m✔ bentoforge Studio live at:\x1b[0m \x1b[36mhttp://${host}:${port}\x1b[0m\n`);
      resolve(server);
    });
  });
}
