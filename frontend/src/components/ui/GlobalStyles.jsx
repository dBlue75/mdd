import React from 'react';
import { THEME, FONT, LAYOUT, BREAKPOINTS } from '../../constants/theme';

// Base rules every page shares, generated from the tokens so they stay in one place.
export default function GlobalStyles() {
  return (
    <style>{`
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #root { height: 100%; }
      body { font-family: ${FONT.stack}; background: ${THEME.cream}; color: ${THEME.charcoal}; }
      button, input, select, textarea { font-family: inherit; }
      :focus-visible { outline: 2px solid ${THEME.tealText}; outline-offset: 2px; }
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-thumb { background: ${THEME.border}; border-radius: 3px; }

      .mdd-container {
        width: 100%;
        max-width: ${LAYOUT.contentMaxWidth}px;
        margin: 0 auto;
        padding-left: ${LAYOUT.gutter}px;
        padding-right: ${LAYOUT.gutter}px;
      }
      @keyframes mddPulse { 0%, 100% { opacity: 1; } 50% { opacity: .4; } }
      .mdd-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-bottom: 16px; }
      /* a card whose table is wider than the screen scrolls inside the card */
      .mdd-scroll { overflow-x: auto !important; }
      .mdd-scroll > * { min-width: 720px; }
      .mdd-stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
      @media (max-width: ${BREAKPOINTS.desktop}px) {
        .mdd-stat-grid { grid-template-columns: repeat(2, 1fr); }
        .mdd-form-grid { grid-template-columns: 1fr 1fr !important; }
      }
      @media (max-width: ${BREAKPOINTS.mobile}px) {
        /* check tables: each row stacks as label, status, finding */
        .mdd-check-head { display: none !important; }
        .check-row { grid-template-columns: 1fr !important; }
        .check-row > div { border-right: none !important; padding: 6px 14px !important; }
        .check-row > div:first-child { padding-top: 12px !important; }
        .check-row > div:last-child { padding-bottom: 12px !important; }
        .mdd-two-col { grid-template-columns: 1fr !important; }
        .mdd-stat-grid { grid-template-columns: 1fr; }
        .mdd-form-grid { grid-template-columns: 1fr !important; }
        .mdd-container { padding-left: ${LAYOUT.gutterMobile}px; padding-right: ${LAYOUT.gutterMobile}px; }
      }
    `}</style>
  );
}
