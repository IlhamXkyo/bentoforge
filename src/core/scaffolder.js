/**
 * bentoforge - Scaffolder
 * Generates ready-to-use React + Tailwind and HTML5 components.
 */

function escapeMarkup(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;');
}

export class Scaffolder {
  /**
   * Generate a complete React + Tailwind Bento Section Component
   * @param {Object} solution MatrixSolver solution
   * @param {Object} clampResult ClampEngine solution
   * @returns {string} React code
   */
  generateReactComponent(solution, clampResult) {
    const cards = solution.placements.map((p) => {
      const isAccent = p.accent;
      const bgClass = isAccent ? 'bg-neutral-900 border border-neutral-700 text-white' : 'bg-neutral-950 border border-neutral-800 text-neutral-200';
      const safeTitle = escapeMarkup(p.title);
      const safeDesc = escapeMarkup(p.description || 'Optimized layout block structured with dense grid flow.');
      
      return `        {/* ${safeTitle} */}
        <div 
          data-bento-card
          className="${p.tailwindClasses} ${bgClass} rounded-2xl p-8 flex flex-col justify-between group overflow-hidden bento-card-interactive"
        >
          <div>
            ${isAccent ? '<div className="mb-4"><span className="inline-block w-2 h-2 rounded-full bg-emerald-400"></span></div>' : ''}
            <h3 className="text-xl md:text-2xl font-bold tracking-tight text-white mb-2">
              ${safeTitle}
            </h3>
            <p className="text-sm md:text-base text-neutral-400 leading-relaxed">
              ${safeDesc}
            </p>
          </div>
          
          <div className="mt-8 pt-4 border-t border-neutral-800/80 flex items-center justify-between text-xs text-neutral-400">
            <span>Grid span: ${p.colSpan}x${p.rowSpan}</span>
            <span className="text-emerald-400 group-hover:translate-x-1 transition-transform">Live Metric &rarr;</span>
          </div>
        </div>`;
    }).join('\n\n');

    return `import React, { useEffect } from 'react';
import { initBentoMotion } from './bento-motion';

export function BentoSection() {
  useEffect(() => {
    const cleanup = initBentoMotion();
    return () => cleanup && cleanup();
  }, []);

  return (
    <section 
      data-bento-section
      className="w-full py-24 md:py-36 bg-black text-white px-6 md:px-12 selection:bg-neutral-800 selection:text-white"
    >
      <div className="max-w-7xl mx-auto">
        {/* Editorial 2-Line Header */}
        <div className="mb-16 md:mb-24 text-center">
          <h2 
            className="${clampResult.tailwindClass}"
            style={{ fontSize: '${clampResult.clampCSS}' }}
          >
            ${escapeMarkup(clampResult.text || 'Deterministic layouts with dense grid flow.')}
          </h2>
          <p className="mt-6 text-neutral-400 text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
            Gapless 2D matrix distribution verified mathematically. Dense-flow packing minimizes visual voids across screen dimensions.
          </p>
        </div>

        {/* Gapless Bento Grid */}
        <div 
          data-bento-grid
          className="${solution.tailwindGridClass}"
        >
${cards}
        </div>
      </div>
    </section>
  );
}
`;
  }

  /**
   * Generate static HTML5 + Tailwind snippet
   */
  generateHTMLSnippet(solution, clampResult) {
    const cards = solution.placements.map((p, idx) => {
      const isAccent = p.accent;
      const bgClass = isAccent ? 'bg-neutral-900 border border-neutral-700 text-white' : 'bg-neutral-950 border border-neutral-800 text-neutral-200';
      return `      <!-- Item ${idx + 1} -->
      <article class="${p.tailwindClasses} ${bgClass} rounded-2xl p-8 flex flex-col justify-between group overflow-hidden">
        <div>
          <h3 class="text-xl md:text-2xl font-bold tracking-tight text-white mb-2">${escapeMarkup(p.title)}</h3>
          <p class="text-sm md:text-base text-neutral-400 leading-relaxed">${escapeMarkup(p.description)}</p>
        </div>
        <div class="mt-8 pt-4 border-t border-neutral-800 flex justify-between text-xs text-neutral-400">
          <span>Span ${p.colSpan}&times;${p.rowSpan}</span>
          <span class="text-emerald-400">Interlocked</span>
        </div>
      </article>`;
    }).join('\n');

    return `<section class="py-24 bg-black text-white px-6">
  <div class="max-w-7xl mx-auto">
    <div class="mb-16 text-center">
      <h2 class="${clampResult.tailwindClass}" style="font-size: ${clampResult.clampCSS};">
        ${escapeMarkup(clampResult.text || 'Engineered layouts. Minimal visual gaps.')}
      </h2>
    </div>
    <div class="${solution.tailwindGridClass}">
${cards}
    </div>
  </div>
</section>`;
  }
}
