import React from 'react';
import { BRAND, BRAND_FONT } from '../constants/theme';
import LandingStyles from '../components/landing/LandingStyles';
import LandingNav from '../components/landing/LandingNav';
import LandingHero from '../components/landing/LandingHero';
import HowItWorks from '../components/landing/HowItWorks';
import FrameworkSection from '../components/landing/FrameworkSection';
import SampleReportSection from '../components/landing/SampleReportSection';
import TrustSection from '../components/landing/TrustSection';
import AudienceSection from '../components/landing/AudienceSection';
import ClosingCta from '../components/landing/ClosingCta';
import LandingFooter from '../components/landing/LandingFooter';

// Public page for logged-out visitors at "/". Design: design/landingPage/. Copy rules (what the
// page must not claim) are in the spec, section 9.
export default function LandingPage() {
  return (
    <div className="lp-root" style={{ background: BRAND.paper, color: BRAND.body, fontFamily: BRAND_FONT.body, minHeight: '100vh' }}>
      <LandingStyles />
      <LandingNav />
      <main>
        <LandingHero />
        <HowItWorks />
        <FrameworkSection />
        <SampleReportSection />
        <TrustSection />
        <AudienceSection />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
