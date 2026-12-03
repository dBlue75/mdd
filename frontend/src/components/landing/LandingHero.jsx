import React from 'react';
import { Link } from 'react-router-dom';
import { BRAND, BRAND_FONT } from '../../constants/theme';
import { LandingContainer } from './landingBits';
import SampleReportCard from './SampleReportCard';
import RequestAccessLink from './RequestAccessLink';

export default function LandingHero() {
  return (
    <div className="lp-ink" style={{ background: BRAND.ink, color: BRAND.onInk }}>
      <LandingContainer style={{ paddingBottom: 96 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 56, alignItems: 'center', paddingTop: 64 }}>
          <div style={{ flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 22 }}>
            <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, letterSpacing: '.12em', textTransform: 'uppercase', color: BRAND.onInkLabel }}>
              For card acquiring teams in India
            </span>
            <h1 className="lp-h1" style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontWeight: 600, fontSize: 56, lineHeight: 1.06 }}>
              From a domain name to an onboarding decision.
            </h1>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, color: BRAND.onInkMuted, maxWidth: 560 }}>
              Submit a merchant's website. In about 30 seconds MDD returns a risk level, a recommendation and a report your team can file, checked against a 16-point framework built on Indian regulation.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center', marginTop: 8 }}>
              <Link className="lp-btn lp-btn-white" to="/login">Log in</Link>
              <RequestAccessLink size={16} underline />
            </div>
            <span style={{ fontSize: 13, color: BRAND.onInkSoft }}>Accounts are set up by your administrator.</span>
          </div>

          <div style={{ flex: '1 1 420px', minWidth: 0 }}>
            <SampleReportCard variant="hero" />
          </div>
        </div>
      </LandingContainer>
    </div>
  );
}
