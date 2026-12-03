import React from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../constants/theme';
import { LandingContainer, H2 } from './landingBits';
import RequestAccessLink from './RequestAccessLink';

export default function ClosingCta() {
  return (
    <section className="lp-ink" style={{ background: BRAND.ink, color: BRAND.onInk }}>
      <LandingContainer style={{ paddingTop: 88, paddingBottom: 88, display: 'flex', flexDirection: 'column', gap: 28 }}>
        <H2 onInk>Onboard merchants on evidence, not guesswork.</H2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
          <Link className="lp-btn lp-btn-white" to="/login">Log in</Link>
          <RequestAccessLink size={16} underline />
        </div>
      </LandingContainer>
    </section>
  );
}
