import React from 'react';
import { BRAND, BRAND_FONT } from '../../constants/theme';
import { Section, H2, cardStyle } from './landingBits';

// Thin-line icons: 2.25 stroke, round caps, blue with sky accents. Decorative, so hidden from
// assistive technology.
function Icon({ children }) {
  return (
    <svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke={BRAND.blue}
      strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

const ICONS = {
  assessors: (
    <Icon>
      <circle cx="9" cy="10" r="4" /><circle cx="9" cy="30" r="4" /><circle cx="20" cy="20" r="4" />
      <path d="M13 11l4 6M13 29l4-6" />
      <path d="M24 20h5" stroke={BRAND.sky} /><path d="M29 15l5 5-5 5" />
    </Icon>
  ),
  rules: (
    <Icon>
      <rect x="6" y="8" width="28" height="24" rx="4" />
      <path d="M13 16h14M13 24h8" />
      <circle cx="27" cy="24" r="1.5" fill={BRAND.sky} stroke="none" />
    </Icon>
  ),
  manipulation: (
    <Icon>
      <path d="M20 5l13 5v10c0 8-6 13-13 15C13 33 7 28 7 20V10z" />
      <path d="M14 20h12" /><circle cx="20" cy="14" r="1.5" fill={BRAND.sky} stroke="none" />
    </Icon>
  ),
  humans: (
    <Icon>
      <circle cx="16" cy="12" r="5" />
      <path d="M6 33c0-6 4.5-10 10-10s10 4 10 10" />
      <path d="M26 17l3.5 3.5L36 13" stroke={BRAND.sky} />
    </Icon>
  ),
  gaps: (
    <Icon>
      <rect x="9" y="5" width="22" height="30" rx="4" />
      <path d="M15 14h10M15 21h10" /><path d="M15 28h4" strokeDasharray="1 4" stroke={BRAND.sky} />
    </Icon>
  ),
};

const ITEMS = [
  { key: 'assessors',    title: 'Multiple independent assessors', text: 'Multiple AI assessors vote on every case, so one odd answer cannot decide it.' },
  { key: 'rules',        title: 'Hard rules come first',       text: "A critical failure always forces a decline. Rules can only tighten the AI's verdict, never loosen it." },
  { key: 'manipulation', title: 'Resistant to manipulation',   text: 'Known attempts to steer the AI are detected and penalised.' },
  { key: 'humans',       title: 'Humans decide',               text: 'Analysts run checks and managers record the final decision, with a full audit trail of who, what and when.' },
  { key: 'gaps',         title: 'Honest about gaps',           text: 'If a check cannot be assessed, the report says so.' },
];

export default function TrustSection() {
  return (
    <Section id="trust" background={BRAND.white}>
      <H2>Built to be relied on</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
        {ITEMS.map(it => (
          <div key={it.key} style={{ ...cardStyle, padding: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {ICONS[it.key]}
            <h3 style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontSize: 20, fontWeight: 600, color: BRAND.ink }}>{it.title}</h3>
            <span style={{ fontSize: 15, lineHeight: 1.6 }}>{it.text}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}
