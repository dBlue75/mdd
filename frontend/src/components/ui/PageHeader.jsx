import React from 'react';
import { BRAND, BRAND_FONT, SPACE } from '../../constants/theme';

// Page title block: title, subtitle, and an optional action slot on the right.
export default function PageHeader({ title, subtitle, actions }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: SPACE.lg, flexWrap: 'wrap', marginBottom: SPACE.xl }}>
      <div>
        <h1 style={{ fontFamily: BRAND_FONT.heading, fontSize: 32, fontWeight: 600, color: BRAND.ink, lineHeight: 1.2 }}>{title}</h1>
        {subtitle && <div style={{ fontSize: 14, color: BRAND.muted, marginTop: SPACE.xs }}>{subtitle}</div>}
      </div>
      {actions && <div style={{ display: 'flex', gap: SPACE.sm, flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  );
}
