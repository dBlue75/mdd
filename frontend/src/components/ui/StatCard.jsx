import React from 'react';
import Card from './Card';
import { BRAND, BRAND_FONT, SPACE } from '../../constants/theme';

// One number with a label: a coloured dot and the label, the value large, an optional sub line.
export default function StatCard({ label, value, sub, dot = BRAND.blue }) {
  return (
    <Card padding={`${SPACE.lg}px ${SPACE.xl}px`}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: BRAND.muted, fontWeight: 500, marginBottom: SPACE.sm }}>
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: dot, flexShrink: 0 }} />
        {label}
      </div>
      <div style={{ fontFamily: BRAND_FONT.heading, fontSize: 36, fontWeight: 600, color: BRAND.ink, lineHeight: 1 }}>{value ?? '—'}</div>
      {sub && <div style={{ fontSize: 12, color: BRAND.muted, marginTop: SPACE.sm }}>{sub}</div>}
    </Card>
  );
}
