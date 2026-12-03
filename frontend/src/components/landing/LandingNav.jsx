import React from 'react';
import { Link } from 'react-router-dom';
import { BRAND, BRAND_FONT } from '../../constants/theme';
import { LandingContainer } from './landingBits';
import ShieldMark from './ShieldMark';
import RequestAccessLink from './RequestAccessLink';

export default function LandingNav() {
  return (
    <header className="lp-ink" style={{ background: BRAND.ink, color: BRAND.onInk }}>
      <LandingContainer>
        <nav aria-label="Main" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '24px 0' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit' }} aria-label="MDD, Merchant Due Diligence, home">
            <ShieldMark />
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <b style={{ fontFamily: BRAND_FONT.heading, fontSize: 18, fontWeight: 600, color: BRAND.onInk }}>MDD</b>
              <span style={{ fontSize: 12, color: BRAND.onInkSoft }}>Merchant Due Diligence</span>
            </span>
          </Link>

          <div className="lp-nav-links" style={{ display: 'flex', flexWrap: 'wrap', gap: 28, fontSize: 15 }}>
            <a className="lp-nav-link" href="#how">How it works</a>
            <a className="lp-nav-link" href="#framework">Framework</a>
            <a className="lp-nav-link" href="#trust">Trust and control</a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <RequestAccessLink />
            <Link className="lp-btn lp-btn-blue" to="/login">Log in</Link>
          </div>
        </nav>
      </LandingContainer>
    </header>
  );
}
