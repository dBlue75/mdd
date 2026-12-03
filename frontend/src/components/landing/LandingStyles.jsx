import React from 'react';
import { BRAND, BREAKPOINTS } from '../../constants/theme';

// Rules inline styles cannot express: hover and focus, and the phone breakpoint.
export default function LandingStyles() {
  return (
    <style>{`
      /* :where() keeps this base rule at zero specificity so the classes below can override it */
      :where(.lp-root) a { color: inherit; }
      .lp-root :focus-visible { outline: 2px solid ${BRAND.blue}; outline-offset: 3px; }
      .lp-ink :focus-visible { outline-color: ${BRAND.white}; }

      .lp-nav-link { color: ${BRAND.onInkMuted}; text-decoration: none; }
      .lp-nav-link:hover { color: ${BRAND.white}; }
      .lp-link-ink { color: ${BRAND.onInkLabel}; }
      .lp-link-ink:hover { color: ${BRAND.white}; }

      .lp-btn { display: inline-block; text-decoration: none; font-weight: 600; border-radius: 8px; transition: background .15s; }
      .lp-btn-blue { background: ${BRAND.blue}; color: ${BRAND.white}; padding: 12px 22px; font-size: 15px; border: 1px solid #2E6FD0; }
      .lp-btn-blue:hover { background: ${BRAND.blueDeep}; }
      .lp-btn-white { background: ${BRAND.white}; color: ${BRAND.ink}; padding: 14px 26px; font-size: 16px; }
      .lp-btn-white:hover { background: ${BRAND.tint}; }

      @media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }

      @media (max-width: ${BREAKPOINTS.mobile}px) {
        .lp-h1 { font-size: 36px !important; }
        .lp-h2 { font-size: 28px !important; }
        .lp-nav-links { display: none !important; }
      }
    `}</style>
  );
}
