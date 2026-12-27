# bentoforge

Deterministic Bento grid solver, 2-line headline clamp calculator, anti-slop HTML/JSX linter, and layout scaffold generator with zero runtime dependencies.

```text
$ node bin/bentoforge.js solve --items 5 --cols 3
Density Score: 100% | Voids Detected: 0 | Gapless: true
```

## Quickstart

Clone the repository and run the CLI directly with Node.js 18+:

```bash
git clone https://github.com/IlhamXkyo/bentoforge.git
cd bentoforge
node bin/bentoforge.js solve --items 5 --cols 3
node bin/bentoforge.js clamp --text "Deterministic layouts with clear hierarchy"
node bin/bentoforge.js lint ./src
node bin/bentoforge.js serve --port 4173
```

Run tests:

```bash
npm test
```

## CLI Reference

| Command | Arguments | Description |
| :--- | :--- | :--- |
| `solve` | `--items <n>`, `--cols <n>`, `--seed <str>` | Solves a rectangular 2D bento grid and prints placements. |
| `clamp` | `--text "<str>"`, `--target <n>` | Calculates fluid CSS `clamp()` and simulates viewport wraps. |
| `lint` | `<file_or_dir>` | Scans JSX, TSX, HTML, Vue, CSS, JS, and TS files for layout/style tells. |
| `scaffold` | `--output <dir>` | Exports React component, GSAP motion script, and CSS hover rules. |
| `serve` | `--port <n>` (default: `4173`) | Starts the local Studio workbench bound to `127.0.0.1`. |

## Programmatic API

```javascript
import { BentoMatrixSolver, ClampEngine, AntiSlopLinter } from './src/index.js';

const solver = new BentoMatrixSolver({ cols: 3, dense: true });
const solution = solver.solve([
  { id: 'hero-card', role: 'hero' },
  { id: 'metric-card', role: 'compact' },
  { id: 'gallery-card', role: 'wide' }
]);

const clamp = new ClampEngine({ targetLines: 2 }).calculate('Engineered layouts without visual voids');
const lint = new AntiSlopLinter().lintString('<div class="max-w-6xl"><h2>Clean</h2></div>');
```

## Security Notes

- The local Studio server binds exclusively to `127.0.0.1`, restricts CORS to `localhost`/`127.0.0.1`, enforces a 1 MB POST payload limit, and blocks directory traversal outside `public/`.
- `Scaffolder` escapes markup characters in generated JSX and HTML templates.

## Limitations

- `bentoforge` is not currently published to npm; run it locally via `node bin/bentoforge.js` or `npm start`.
- `ClampEngine` estimates line wraps using an average glyph width ratio (`0.52em`) rather than real browser font metrics.
- Dynamic Tailwind class strings (such as `lg:grid-cols-3`) require safelisting if Tailwind purges dynamically generated templates.
- The Studio workbench HTML loads Tailwind Play CDN and Google Fonts when opened with internet access.
- `AntiSlopLinter` uses heuristic regex checks and can match string literals inside inline `<script>` blocks.

## License

MIT. See [LICENSE](LICENSE).
