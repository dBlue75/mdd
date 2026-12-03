import React from 'react';
import { BRAND } from '../../constants/theme';
import { LandingContainer } from './landingBits';

export default function LandingFooter() {
  return (
    <footer className="lp-ink" style={{ background: BRAND.ink, color: BRAND.onInkSoft }}>
      <LandingContainer>
        <div style={{
          borderTop: `1px solid ${BRAND.inkChip}`, padding: '24px 0', display: 'flex', flexWrap: 'wrap',
          justifyContent: 'space-between', gap: 12, fontSize: 13,
        }}>
          <span>MDD · Merchant Due Diligence</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </LandingContainer>
    </footer>
  );
}
