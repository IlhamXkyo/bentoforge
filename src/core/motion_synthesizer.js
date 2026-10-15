/**
 * bentoforge - Motion Synthesizer
 * Generates production-ready GSAP scripts and CSS spring presets conforming to Awwwards standards.
 * Guaranteed to include strict prefers-reduced-motion fallbacks.
 */

export class MotionSynthesizer {
  /**
   * Generate GSAP script boilerplate with ScrollTrigger and reduced motion guard.
   * @param {Object} [options]
   * @param {boolean} [options.scrollPinning=true]
   * @param {boolean} [options.imageScaleFade=true]
   * @param {boolean} [options.textScrub=true]
   * @param {boolean} [options.cardStack=true]
   * @returns {string} Clean, production-ready JavaScript code.
   */
  generateGSAPScript(options = {}) {
    const opts = {
      scrollPinning: options.scrollPinning !== false,
      imageScaleFade: options.imageScaleFade !== false,
      textScrub: options.textScrub !== false,
      cardStack: options.cardStack !== false
    };

    return `// bentoforge - Awwwards-Grade GSAP Motion Engine with Reduced-Motion Guard
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initBentoMotion() {
  const mm = gsap.matchMedia();

  // 1. Reduced-motion fallback (Instant static resolution)
  mm.add('(prefers-reduced-motion: reduce)', () => {
    gsap.set('[data-bento-card]', { opacity: 1, scale: 1, y: 0 });
    gsap.set('[data-scrub-word]', { opacity: 1 });
    gsap.set('[data-hero-media]', { scale: 1, opacity: 1 });
  });

  // 2. Cinematic Motion Experience
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    ${opts.scrollPinning ? `
    // A. Section Split Pinning
    if (document.querySelector('[data-pinned-header]')) {
      ScrollTrigger.create({
        trigger: '[data-bento-section]',
        start: 'top 15%',
        end: 'bottom 85%',
        pin: '[data-pinned-header]',
        pinSpacing: false
      });
    }` : ''}

    ${opts.imageScaleFade ? `
    // B. Image Scale & Drift
    gsap.utils.toArray('[data-hero-media]').forEach((img) => {
      gsap.fromTo(img, 
        { scale: 0.88, opacity: 0.6 },
        {
          scale: 1.0,
          opacity: 1.0,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: img,
            start: 'top 85%',
            end: 'top 30%',
            scrub: 1
          }
        }
      );
    });` : ''}

    ${opts.textScrub ? `
    // C. Scrubbing Word-by-Word Text Reveal
    const words = gsap.utils.toArray('[data-scrub-word]');
    if (words.length > 0) {
      gsap.fromTo(words,
        { opacity: 0.15 },
        {
          opacity: 1.0,
          stagger: 0.05,
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-scrub-container]',
            start: 'top 75%',
            end: 'bottom 45%',
            scrub: true
          }
        }
      );
    }` : ''}

    ${opts.cardStack ? `
    // D. Bento Card Entrance Stagger
    gsap.from('[data-bento-card]', {
      y: 36,
      opacity: 0,
      stagger: 0.08,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '[data-bento-grid]',
        start: 'top 80%',
        once: true
      }
    });` : ''}
  });

  return () => mm.revert();
}
`;
  }

  /**
   * Generate CSS spring hover and micro-interaction classes.
   * @returns {string} Pure CSS rules
   */
  generateCSSPhysics() {
    return `/* bentoforge - Physics-Based Micro-Interactions */
@media (prefers-reduced-motion: no-preference) {
  .bento-card-interactive {
    transition: transform 600ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 600ms cubic-bezier(0.16, 1, 0.3, 1);
    will-change: transform;
  }
  
  .bento-card-interactive:hover {
    transform: translateY(-4px) scale(1.01);
  }

  .bento-media-zoom {
    transition: transform 800ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .bento-card-interactive:hover .bento-media-zoom {
    transform: scale(1.05);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bento-card-interactive,
  .bento-media-zoom {
    transition: none !important;
    transform: none !important;
  }
}
`;
  }
}
