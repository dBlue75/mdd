import React from 'react';
import { BRAND, BRAND_FONT } from '../../constants/theme';

// Small shared pieces for the landing page sections.

export function LandingContainer({ children, style }) {
  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', boxSizing: 'border-box', ...style }}>
      {children}
    </div>
  );
}

// A full-width band with a background colour and the standard content column inside it.
export function Section({ id, background = BRAND.paper, children }) {
  return (
    <section id={id} style={{ background }}>
      <LandingContainer style={{ paddingTop: 72, paddingBottom: 88, display: 'flex', flexDirection: 'column', gap: 32 }}>
        {children}
      </LandingContainer>
    </section>
  );
}

export function H2({ children, onInk = false }) {
  return (
    <h2 className="lp-h2" style={{
      margin: 0, fontFamily: BRAND_FONT.heading, fontWeight: 600, fontSize: 36, lineHeight: 1.15,
      color: onInk ? BRAND.onInk : BRAND.ink,
    }}>
      {children}
    </h2>
  );
}

export const cardStyle = {
  background: BRAND.white, border: `1px solid ${BRAND.line}`, borderRadius: 14,
};
