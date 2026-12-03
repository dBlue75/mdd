import React from 'react';
import { BRAND, BRAND_FONT } from '../../constants/theme';
import { Section, H2, cardStyle } from './landingBits';

const STEPS = [
  { n: '01', title: 'Submit a domain',     text: 'That is all the analyst provides.' },
  { n: '02', title: 'MDD reads the site',  text: 'Homepage, contact, about and policy pages, checked against the 16-point framework.' },
  { n: '03', title: 'You get a verdict',   text: 'A risk level, a recommendation, the key signals behind it and a printable report.' },
];

export default function HowItWorks() {
  return (
    <Section id="how" background={BRAND.paper}>
      <H2>How it works</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24 }}>
        {STEPS.map(s => (
          <div key={s.n} style={{ ...cardStyle, padding: 28, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 14, color: BRAND.blue }}>{s.n}</span>
            <h3 style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontSize: 20, fontWeight: 600, color: BRAND.ink }}>{s.title}</h3>
            <span style={{ fontSize: 15, lineHeight: 1.6 }}>{s.text}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}
