import React from 'react';
import { BRAND, BRAND_FONT, RISK } from '../../constants/theme';

// An illustrative report. `example-store.in` is a placeholder: never replace it with a real
// merchant's domain. Status is always a word as well as a colour.
const ROWS = [
  { name: 'Mandatory disclosures',   status: 'Pass',         color: RISK.low.text },
  { name: 'Card-category fit (MCC)', status: 'Review',       color: RISK.medium.text },
  { name: 'Prohibited content',      status: 'Pass',         color: RISK.low.text },
  { name: 'Negative news',           status: 'Not assessed', color: BRAND.muted },
];

// variant "hero": sits on the dark hero and carries the one shadow on the page.
// variant "full": the larger version in its own section, a plain bordered card.
export default function SampleReportCard({ variant = 'hero' }) {
  const full = variant === 'full';
  return (
    <div style={{
      background: BRAND.white, color: BRAND.body, borderRadius: 14, boxSizing: 'border-box',
      padding: full ? 36 : 28, display: 'flex', flexDirection: 'column', gap: full ? 18 : 14,
      ...(full ? { border: `1px solid ${BRAND.line}` } : { boxShadow: '0 30px 60px rgba(0,0,0,.28)' }),
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: BRAND.muted }}>Sample report</span>
        <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.blue }}>example-store.in</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <span style={{ background: RISK.medium.bg, color: RISK.medium.text, borderRadius: 8, padding: '8px 12px', fontWeight: 600, fontSize: 15 }}>Medium risk</span>
        <span style={{ fontFamily: BRAND_FONT.heading, fontWeight: 600, fontSize: full ? 20 : 19, color: BRAND.ink }}>Approve with conditions</span>
      </div>

      <div style={{ fontSize: full ? 15 : 14, lineHeight: 1.55 }}>
        Key signal: product range spans two card categories. Confirm the MCC before enabling payments.
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: full ? 15 : 14 }}>
        {ROWS.map(r => (
          <div key={r.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderTop: `1px solid ${BRAND.lineSoft}`, paddingTop: 8 }}>
            <span>{r.name}</span>
            <span style={{ color: r.color, fontWeight: 600 }}>{r.status}</span>
          </div>
        ))}
      </div>

      <span style={{ fontSize: 12, color: BRAND.muted }}>Illustrative values</span>
    </div>
  );
}
