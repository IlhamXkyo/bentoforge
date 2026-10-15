/**
 * bentoforge - Anti-Slop Linter
 * Scans JSX, TSX, HTML, Vue, and CSS for AI-generated design tells:
 * - Cheap meta-labels ("SECTION 01", "QUESTION 05")
 * - Eyebrow pill badges stacked above headings
 * - AI assistant palette defaults (indigo/violet glows)
 * - Constrained hero containers triggering 5-6 line wraps
 * - Bento grids missing grid-flow-dense
 * - Animations missing prefers-reduced-motion
 */

export class AntiSlopLinter {
  constructor() {
    this.rules = [
      {
        id: 'no-meta-labels',
        name: 'No Cheap Meta-Labels',
        severity: 'FAIL',
        description: 'Bans arbitrary index labels like "SECTION 01", "FEATURE 03", "QUESTION 05".',
        pattern: /\b(SECTION\s*\d{1,2}|STEP\s*\d{1,2}|FEATURE\s*\d{1,2}|QUESTION\s*\d{1,2}|01\s*\/\s*0\d)\b/i,
        remedy: 'Remove the meta-label. Order is shown by layout hierarchy and position, not index stamps.'
      },
      {
        id: 'no-ai-violet-palette',
        name: 'No Assistant Violet Defaults',
        severity: 'WARN',
        description: 'Detects generic AI color clichés (indigo/violet #6366f1, #8b5cf6, from-indigo-500).',
        pattern: /(#6366f1|#8b5cf6|from-indigo-|to-purple-|bg-indigo-600|bg-purple-600)/i,
        remedy: 'Use a calibrated semantic palette with one ground, one ink, and one deliberate accent.'
      },
      {
        id: 'no-eyebrow-pill-badge',
        name: 'No Eyebrow Badges',
        severity: 'FAIL',
        description: 'Detects tiny letter-spaced pill badges stacked directly above hero titles.',
        pattern: /<(span|div|p)[^>]*class=["'][^"']*(rounded-full|tracking-widest|uppercase)[^"']*["'][^>]*>\s*(new|v\d|update|beta|ai powered|announcement)/i,
        remedy: 'Eliminate the eyebrow chip. Integrate key info directly into the headline or supporting statement.'
      },
      {
        id: 'hero-container-width',
        name: 'Hero Container Width Protection',
        severity: 'FAIL',
        description: 'Bans narrow containers on primary headings (max-w-md, max-w-lg, max-w-xl) that cause 6-line wrapping.',
        pattern: /class=["'][^"']*(max-w-sm|max-w-md|max-w-lg|max-w-xl|max-w-2xl)[^"']*["'][^>]*>\s*<h1/i,
        remedy: 'Expand container to max-w-5xl, max-w-6xl, or w-full so headline breathes horizontally in <= 2 lines.'
      },
      {
        id: 'bento-dense-flow',
        name: 'Bento Grid Dense Flow',
        severity: 'WARN',
        description: 'Ensures CSS grids use grid-flow-dense (grid-auto-flow: dense) to prevent blank voids.',
        check: (content) => {
          if (content.includes('grid-cols-') && !content.includes('grid-flow-dense') && !content.includes('dense')) {
            return {
              match: 'grid-cols- without grid-flow-dense',
              line: 1
            };
          }
          return null;
        },
        remedy: 'Add grid-flow-dense to the parent grid container to let smaller items auto-fill empty cells.'
      },
      {
        id: 'reduced-motion-guard',
        name: 'Reduced Motion Guard',
        severity: 'FAIL',
        description: 'Ensures GSAP ScrollTrigger or animations honor prefers-reduced-motion.',
        check: (content) => {
          const hasAnimation = /gsap\.(to|from|timeline)|ScrollTrigger|@keyframes/i.test(content);
          const hasReducedMotion = /prefers-reduced-motion|useReducedMotion|matchMedia/i.test(content);
          if (hasAnimation && !hasReducedMotion) {
            return {
              match: 'Animation detected without prefers-reduced-motion check',
              line: 1
            };
          }
          return null;
        },
        remedy: 'Wrap animations in window.matchMedia("(prefers-reduced-motion: reduce)") or gsap.matchMedia().'
      },
      {
        id: 'no-thin-hairlines',
        name: 'No Thin Hairline Dividers',
        severity: 'WARN',
        description: 'Flags excessive 1px hairline borders used as artificial structure.',
        pattern: /class=["'][^"']*(border-white\/10|border-gray-200|divide-y)[^"']*["']/i,
        remedy: 'Differentiate surfaces through subtle tone steps in background color or generous whitespace.'
      }
    ];
  }

  /**
   * Lint a single code string
   * @param {string} content
   * @param {string} [filename='anonymous']
   * @returns {Object} Lint report
   */
  lintString(content, filename = 'anonymous') {
    const lines = (content || '').split('\n');
    const issues = [];

    for (const rule of this.rules) {
      if (rule.pattern) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const match = line.match(rule.pattern);
          if (match) {
            issues.push({
              file: filename,
              line: i + 1,
              ruleId: rule.id,
              ruleName: rule.name,
              severity: rule.severity,
              description: rule.description,
              matched: match[0],
              remedy: rule.remedy
            });
          }
        }
      } else if (rule.check) {
        const result = rule.check(content);
        if (result) {
          issues.push({
            file: filename,
            line: result.line || 1,
            ruleId: rule.id,
            ruleName: rule.name,
            severity: rule.severity,
            description: rule.description,
            matched: result.match,
            remedy: rule.remedy
          });
        }
      }
    }

    const failCount = issues.filter((i) => i.severity === 'FAIL').length;
    const warnCount = issues.filter((i) => i.severity === 'WARN').length;
    const score = Math.max(0, 100 - failCount * 25 - warnCount * 10);

    return {
      file: filename,
      passed: failCount === 0,
      score,
      failCount,
      warnCount,
      issues
    };
  }
}
