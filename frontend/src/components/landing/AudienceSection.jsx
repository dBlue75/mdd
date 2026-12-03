import React from 'react';
import { BRAND, BRAND_FONT } from '../../constants/theme';
import { Section, H2, cardStyle } from './landingBits';

const AUDIENCES = ['Banks', 'Payment aggregators', 'Acquirers'];

export default function AudienceSection() {
  return (
    <Section background={BRAND.paper}>
      <H2>For the teams that sign off on merchants</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24 }}>
        {AUDIENCES.map(a => (
          <div key={a} style={{ ...cardStyle, padding: 28 }}>
            <h3 style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontSize: 20, fontWeight: 600, color: BRAND.ink }}>{a}</h3>
          </div>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, maxWidth: 760 }}>
        Compliance and risk teams that must decide whether an online merchant is legitimate before enabling card payments.
      </p>
    </Section>
  );
}
