import React from 'react';
import { BRAND, BRAND_FONT } from '../../constants/theme';
import { FRAMEWORK_GROUPS } from '../../constants/frameworkChecks';
import { Section, H2, cardStyle } from './landingBits';

// "Automated" and "Coming soon" are shown as words, never colour alone.
function Tag({ automated }) {
  return (
    <span style={{
      flexShrink: 0, fontSize: 12, fontWeight: 500, borderRadius: 6, padding: '3px 8px', whiteSpace: 'nowrap',
      background: automated ? BRAND.tint : BRAND.paper, color: automated ? BRAND.blue : BRAND.muted,
    }}>
      {automated ? 'Automated' : 'Coming soon'}
    </span>
  );
}

export default function FrameworkSection() {
  return (
    <Section id="framework" background={BRAND.white}>
      <H2>A 16-point framework, built for Indian acquiring</H2>
      <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, maxWidth: 760 }}>
        Every merchant is assessed against the same 16 points in three groups. Checks that need a data source we have not connected yet are reported as not assessed, never guessed.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
        {FRAMEWORK_GROUPS.map(g => (
          <div key={g.id} style={{ ...cardStyle, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontSize: 20, fontWeight: 600, color: BRAND.ink }}>
              {g.label} <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 14, fontWeight: 400, color: BRAND.muted }}>({g.items.length})</span>
            </h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
              {g.items.map((item, i) => (
                <li key={item.label} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
                  padding: '10px 0', fontSize: 15, borderTop: i === 0 ? 'none' : `1px solid ${BRAND.lineSoft}`,
                }}>
                  <span>{item.label}</span>
                  <Tag automated={item.automated} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div style={{ background: BRAND.tint, borderRadius: 14, padding: '20px 24px', fontSize: 15, lineHeight: 1.6, color: BRAND.ink }}>
        <b style={{ fontWeight: 600 }}>Indian regulation built in:</b> PECA 2019, COTPA 2003, RBI payment aggregator guidelines, the E-Commerce Rules 2020 and the IT Act.
      </div>
    </Section>
  );
}
