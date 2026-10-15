/**
 * bentoforge - Clamp Engine
 * The 2-Line Iron Rule Arithmetic Engine.
 * Calculates fluid CSS clamp() values and container widths to guarantee
 * headlines never exceed two lines across mobile, tablet, and desktop viewports.
 */

export class ClampEngine {
  constructor(options = {}) {
    this.targetLines = options.targetLines || 2;
    this.viewports = [
      { name: 'Mobile', width: 390, contentWidth: 342 },
      { name: 'Tablet', width: 768, contentWidth: 704 },
      { name: 'Laptop', width: 1024, contentWidth: 928 },
      { name: 'Desktop', width: 1440, contentWidth: 1280 }
    ];
  }

  /**
   * Analyze headline text and calculate optimal clamp and container geometry.
   * @param {string} text The headline string.
   * @param {Object} [options]
   * @param {number} [options.targetLines=2]
   * @param {number} [options.tracking=-0.03]
   * @param {number} [options.leading=0.98]
   * @returns {Object} Analysis with clamp formula, line counts per viewport, and recommendations.
   */
  calculate(text, options = {}) {
    const rawText = (text || '').trim();
    if (!rawText) {
      return {
        text: '',
        charCount: 0,
        wordCount: 0,
        isValid: true,
        clampCSS: 'clamp(2.5rem, 6vw, 5rem)',
        containerClass: 'max-w-6xl mx-auto',
        viewportResults: [],
        suggestions: []
      };
    }

    const targetLines = options.targetLines || this.targetLines;
    const words = rawText.split(/\s+/);
    const charCount = rawText.length;
    const wordCount = words.length;

    // Approximate average glyph width ratio relative to font size for modern display grotesks
    // (Cabinet Grotesk / Satoshi / Geist have an average character width ratio ~ 0.52em)
    const glyphAspect = 0.52;

    // Determine target clamp boundaries based on text length
    let minRem = 1.75;
    let vwRate = 5.2;
    let maxRem = 4.75;
    let containerClass = 'max-w-6xl mx-auto';

    if (charCount <= 25) {
      // Very short punchy headline (e.g. "Pure Taste")
      minRem = 2.5;
      vwRate = 7.0;
      maxRem = 6.0;
      containerClass = 'max-w-6xl mx-auto';
    } else if (charCount <= 50) {
      // Standard headline (e.g. "Deterministic layouts with precision")
      minRem = 1.75;
      vwRate = 5.2;
      maxRem = 4.5;
      containerClass = 'max-w-6xl mx-auto';
    } else if (charCount <= 75) {
      // Longer editorial statement
      minRem = 1.5;
      vwRate = 4.2;
      maxRem = 3.75;
      containerClass = 'max-w-7xl mx-auto';
    } else {
      // Extended headline
      minRem = 1.25;
      vwRate = 3.5;
      maxRem = 3.0;
      containerClass = 'max-w-full mx-auto';
    }

    const clampCSS = `clamp(${minRem}rem, ${vwRate}vw, ${maxRem}rem)`;

    // Simulate wrapping across viewports
    const viewportResults = this.viewports.map((vp) => {
      // Compute effective font size in pixels for this viewport width
      const vwPx = (vp.width * vwRate) / 100;
      const minPx = minRem * 16;
      const maxPx = maxRem * 16;
      const fontSizePx = Math.max(minPx, Math.min(maxPx, vwPx));

      // Container effective constraint
      let containerMaxPx = vp.contentWidth;
      if (containerClass.includes('max-w-5xl')) containerMaxPx = Math.min(containerMaxPx, 1024);
      if (containerClass.includes('max-w-6xl')) containerMaxPx = Math.min(containerMaxPx, 1152);
      if (containerClass.includes('max-w-7xl')) containerMaxPx = Math.min(containerMaxPx, 1280);

      // Estimate average line capacity in characters
      const charWidthPx = fontSizePx * glyphAspect;
      const maxCharsPerLine = Math.floor(containerMaxPx / charWidthPx);

      // Wrap simulation
      const lines = [];
      let currentLine = '';

      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (testLine.length <= maxCharsPerLine) {
          currentLine = testLine;
        } else {
          if (currentLine) lines.push(currentLine);
          currentLine = word;
        }
      }
      if (currentLine) lines.push(currentLine);

      const lineCount = lines.length;
      const status = lineCount <= targetLines ? 'PASS' : lineCount === targetLines + 1 ? 'WARN' : 'FAIL';

      return {
        viewport: vp.name,
        width: vp.width,
        fontSizePx: Math.round(fontSizePx),
        estimatedLineCount: lineCount,
        maxCharsPerLine,
        lines,
        status
      };
    });

    const isAllPass = viewportResults.every((r) => r.status === 'PASS');
    const hasFail = viewportResults.some((r) => r.status === 'FAIL');

    const suggestions = [];
    if (!isAllPass) {
      if (charCount > 60) {
        suggestions.push(`Text is ${charCount} chars. Trimming to under 45 characters guarantees 2-line compliance everywhere.`);
      }
      suggestions.push(`Reduce maximum clamp from ${maxRem}rem to ${(maxRem * 0.85).toFixed(2)}rem, or use w-full container.`);
    }

    return {
      text: rawText,
      charCount,
      wordCount,
      targetLines,
      isValid: isAllPass,
      hasFail,
      clampCSS,
      containerClass,
      styles: {
        fontSize: clampCSS,
        lineHeight: options.leading || 0.95,
        letterSpacing: `${options.tracking || -0.03}em`,
        textWrap: 'balance'
      },
      tailwindClass: `${containerClass} text-center font-bold tracking-tight leading-[0.95] [text-wrap:balance]`,
      viewportResults,
      suggestions
    };
  }
}
