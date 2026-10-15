#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BentoMatrixSolver } from '../src/core/matrix_solver.js';
import { ClampEngine } from '../src/core/clamp_engine.js';
import { AntiSlopLinter } from '../src/core/linter.js';
import { MotionSynthesizer } from '../src/core/motion_synthesizer.js';
import { Scaffolder } from '../src/core/scaffolder.js';
import { startStudioServer } from '../src/server/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const command = args[0] || 'help';

function printHelp() {
  console.log(`
\x1b[1m\x1b[38;2;16;185;129mbentoforge\x1b[0m v1.0.0
Deterministic zero-slop Bento grid solver, 2-line headline clamp calculator,
and Awwwards-grade GSAP layout scaffold generator.

\x1b[1mUSAGE:\x1b[0m
  bentoforge <command> [options]

\x1b[1mCOMMANDS:\x1b[0m
  \x1b[36msolve\x1b[0m      Solve gapless 2D bento grid layout
             Options: --items <n> --cols <n> --seed <text>
  \x1b[36mclamp\x1b[0m      Calculate 2-line headline clamp and container width
             Options: --text "<string>" --target <lines>
  \x1b[36mlint\x1b[0m       Scan files/directories for AI slop tells & bento voids
             Usage: bentoforge lint <file_or_dir>
  \x1b[36mscaffold\x1b[0m   Export production-ready React/HTML bento layout
             Options: --output <dir> --cols <n>
  \x1b[36mserve\x1b[0m      Start the interactive Studio workbench web UI
             Options: --port <number> (default 4173)
  \x1b[36mhelp\x1b[0m       Show this help manual
`);
}

async function run() {
  switch (command) {
    case 'serve': {
      const portIdx = args.indexOf('--port');
      const port = portIdx !== -1 && args[portIdx + 1] ? parseInt(args[portIdx + 1], 10) : 4173;
      await startStudioServer({ port });
      break;
    }

    case 'solve': {
      const itemsIdx = args.indexOf('--items');
      const colsIdx = args.indexOf('--cols');
      const seedIdx = args.indexOf('--seed');

      const count = itemsIdx !== -1 ? parseInt(args[itemsIdx + 1], 10) : 5;
      const cols = colsIdx !== -1 ? parseInt(args[colsIdx + 1], 10) : 3;
      const seed = seedIdx !== -1 ? args[seedIdx + 1] : 'bentoforge';

      const solver = new BentoMatrixSolver({ cols, dense: true });
      const solution = solver.synthesize(seed, count, cols);

      console.log(`\n\x1b[1m\x1b[32m✔ Bento Matrix Solved\x1b[0m (${cols} columns, ${count} items)`);
      console.log(`Density Score: \x1b[32m${solution.densityScore}%\x1b[0m | Voids Detected: \x1b[32m${solution.voidCount}\x1b[0m | Gapless: \x1b[32m${solution.isGapless}\x1b[0m\n`);

      console.log('\x1b[1mMatrix Distribution (2D Bin):\x1b[0m');
      solution.matrix.forEach((row, r) => {
        const rowStr = row.map((cell) => (cell ? `[${cell.padEnd(12, ' ')}]` : '[   EMPTY    ]')).join(' ');
        console.log(`Row ${r + 1}: ${rowStr}`);
      });

      console.log('\n\x1b[1mTailwind Grid Container:\x1b[0m');
      console.log(`  className="${solution.tailwindGridClass}"\n`);

      console.log('\x1b[1mCard Assignments:\x1b[0m');
      solution.placements.forEach((p, idx) => {
        console.log(`  ${idx + 1}. \x1b[36m${p.id}\x1b[0m: Span ${p.colSpan}x${p.rowSpan} -> class="${p.tailwindClasses}"`);
      });
      console.log('');
      break;
    }

    case 'clamp': {
      const textIdx = args.indexOf('--text');
      const titleIdx = args.indexOf('--title');
      const targetIdx = args.indexOf('--target');

      const text = textIdx !== -1 ? args[textIdx + 1] : titleIdx !== -1 ? args[titleIdx + 1] : 'Deterministic layouts with zero AI slop';
      const targetLines = targetIdx !== -1 ? parseInt(args[targetIdx + 1], 10) : 2;

      const engine = new ClampEngine({ targetLines });
      const res = engine.calculate(text);

      console.log(`\n\x1b[1m\x1b[32m✔ 2-Line Headline Clamp Analysis\x1b[0m`);
      console.log(`Text: "${res.text}" (${res.charCount} chars, ${res.wordCount} words)`);
      console.log(`Calculated Clamp: \x1b[36m${res.clampCSS}\x1b[0m`);
      console.log(`Container Constraint: \x1b[36m${res.containerClass}\x1b[0m\n`);

      console.log('\x1b[1mViewport Wrapping Simulation:\x1b[0m');
      res.viewportResults.forEach((vp) => {
        const color = vp.status === 'PASS' ? '\x1b[32m' : vp.status === 'WARN' ? '\x1b[33m' : '\x1b[31m';
        console.log(`  ${vp.viewport.padEnd(8, ' ')} (${vp.width}px): ${color}${vp.status}\x1b[0m -> ${vp.estimatedLineCount} line(s) (approx max ${vp.maxCharsPerLine} chars/line)`);
        vp.lines.forEach((l, i) => console.log(`    Line ${i + 1}: "${l}"`));
      });

      if (res.suggestions.length > 0) {
        console.log('\n\x1b[33mSuggestions:\x1b[0m');
        res.suggestions.forEach((s) => console.log(`  - ${s}`));
      }
      console.log('');
      break;
    }

    case 'lint': {
      const targetPath = args[1] || '.';
      const linter = new AntiSlopLinter();
      const filesToScan = [];

      function collect(p) {
        if (!fs.existsSync(p)) return;
        const stat = fs.statSync(p);
        if (stat.isDirectory()) {
          const entries = fs.readdirSync(p);
          for (const e of entries) {
            if (e === 'node_modules' || e === '.git' || e === '.taste-skill' || e === 'tests' || e === 'demo-scaffold') continue;
            collect(path.join(p, e));
          }
        } else if (/\.(jsx|tsx|html|vue|css|js|ts)$/.test(p)) {
          filesToScan.push(p);
        }
      }

      collect(targetPath);

      console.log(`\n\x1b[1m\x1b[32mScanning ${filesToScan.length} file(s) for AI slop tells...\x1b[0m\n`);

      let totalFails = 0;
      let totalWarns = 0;

      for (const file of filesToScan) {
        const content = fs.readFileSync(file, 'utf-8');
        const report = linter.lintString(content, file);
        if (report.issues.length > 0) {
          totalFails += report.failCount;
          totalWarns += report.warnCount;
          console.log(`\x1b[1m${file}\x1b[0m (Score: ${report.score}/100)`);
          report.issues.forEach((iss) => {
            const sevColor = iss.severity === 'FAIL' ? '\x1b[31mFAIL' : '\x1b[33mWARN';
            console.log(`  [Line ${iss.line}] ${sevColor}\x1b[0m ${iss.ruleName}: "${iss.matched}"`);
            console.log(`    Remedy: ${iss.remedy}`);
          });
          console.log('');
        }
      }

      if (totalFails === 0 && totalWarns === 0) {
        console.log(`\x1b[32m✔ Clean! Zero AI slop tells detected across all scanned files.\x1b[0m\n`);
      } else {
        console.log(`Scan completed with \x1b[31m${totalFails} FAIL(s)\x1b[0m and \x1b[33m${totalWarns} WARN(s)\x1b[0m.`);
        if (totalFails > 0) process.exit(1);
      }
      break;
    }

    case 'scaffold': {
      const outIdx = args.indexOf('--output');
      const outDir = outIdx !== -1 ? args[outIdx + 1] : './bento-scaffold';

      const solver = new BentoMatrixSolver({ cols: 3, dense: true });
      const solution = solver.synthesize('bentoforge-scaffold', 5, 3);

      const clampEngine = new ClampEngine({ targetLines: 2 });
      const clampResult = clampEngine.calculate('Engineered layouts with zero AI slop');

      const scaffolder = new Scaffolder();
      const motion = new MotionSynthesizer();

      const reactComp = scaffolder.generateReactComponent(solution, clampResult);
      const motionScript = motion.generateGSAPScript();
      const cssPhysics = motion.generateCSSPhysics();

      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
      }

      fs.writeFileSync(path.join(outDir, 'BentoSection.jsx'), reactComp, 'utf-8');
      fs.writeFileSync(path.join(outDir, 'bento-motion.js'), motionScript, 'utf-8');
      fs.writeFileSync(path.join(outDir, 'bento-physics.css'), cssPhysics, 'utf-8');

      console.log(`\n\x1b[32m✔ Scaffold generated in ${outDir}:\x1b[0m`);
      console.log(`  - BentoSection.jsx (React + Tailwind)`);
      console.log(`  - bento-motion.js (GSAP + Reduced Motion)`);
      console.log(`  - bento-physics.css (Spring Physics)\n`);
      break;
    }

    case 'help':
    default:
      printHelp();
      break;
  }
}

run().catch((err) => {
  console.error('\x1b[31mError:\x1b[0m', err);
  process.exit(1);
});
