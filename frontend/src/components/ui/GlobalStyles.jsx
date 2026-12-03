import React from 'react';
import { BRAND, BRAND_FONT, LAYOUT, BREAKPOINTS } from '../../constants/theme';

// Base rules every page shares, generated from the tokens so they stay in one place.
export default function GlobalStyles() {
  return (
    <style>{`
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #root { height: 100%; }
      body { font-family: ${BRAND_FONT.body}; background: ${BRAND.paper}; color: ${BRAND.body}; }
      h1, h2, h3 { font-family: ${BRAND_FONT.heading}; font-weight: 600; }
      button, input, select, textarea { font-family: inherit; }
      :focus-visible { outline: 2px solid ${BRAND.blue}; outline-offset: 2px; }
      ::-webkit-scrollbar { width: 6px; height: 6px; }
      ::-webkit-scrollbar-thumb { background: ${BRAND.line}; border-radius: 3px; }

      .mdd-field:focus { outline: none; border-color: ${BRAND.blue}; box-shadow: 0 0 0 1px ${BRAND.blue}; }
      .mdd-field::placeholder { color: ${BRAND.muted}; opacity: .8; }
      .mdd-btn:disabled { opacity: .55; cursor: not-allowed; }
      .mdd-btn-primary:hover:not([disabled]) { background: ${BRAND.blueDeep} !important; }
      .mdd-btn-secondary:hover:not([disabled]) { background: ${BRAND.tint} !important; }
      .mdd-link { color: ${BRAND.blue}; text-decoration: none; font-weight: 500; }
      .mdd-link:hover { color: ${BRAND.blueDeep}; text-decoration: underline; }
      .mdd-row-link:hover { background: ${BRAND.paper}; }

      .mdd-container {
        width: 100%;
        max-width: ${LAYOUT.contentMaxWidth}px;
        margin: 0 auto;
        padding-left: 24px;
        padding-right: 24px;
      }
      @keyframes mddPulse { 0%, 100% { opacity: 1; } 50% { opacity: .4; } }
      @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
      .mdd-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-bottom: 16px; }
      /* a card whose table is wider than the screen scrolls inside the card */
      .mdd-scroll { overflow-x: auto !important; }
      .mdd-scroll > * { min-width: 720px; }
      .mdd-stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
      .mdd-detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }
      @media (max-width: ${BREAKPOINTS.desktop}px) {
        .mdd-stat-grid { grid-template-columns: repeat(2, 1fr); }
        .mdd-form-grid { grid-template-columns: 1fr 1fr !important; }
        .mdd-detail-grid { grid-template-columns: 1fr; }
        .mdd-framework-grid { grid-template-columns: 1fr !important; }
      }
      @media (max-width: ${BREAKPOINTS.mobile}px) {
        /* check tables: each row stacks as label, status, finding */
        .mdd-check-head { display: none !important; }
        .check-row { grid-template-columns: 1fr !important; }
        .check-row > div { padding: 6px 16px !important; }
        .check-row > div:first-child { padding-top: 12px !important; }
        .check-row > div:last-child { padding-bottom: 12px !important; }
        .mdd-two-col { grid-template-columns: 1fr !important; }
        .mdd-stat-grid { grid-template-columns: 1fr; }
        .mdd-form-grid { grid-template-columns: 1fr !important; }
        .mdd-container { padding-left: 16px; padding-right: 16px; }
      }
    `}</style>
  );
}
