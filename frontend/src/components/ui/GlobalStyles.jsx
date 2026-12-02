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
      @media (max-width: ${BREAKPOINTS.mobile}px) {
        .mdd-container { padding-left: ${LAYOUT.gutterMobile}px; padding-right: ${LAYOUT.gutterMobile}px; }
      }
    `}</style>
  );
}
