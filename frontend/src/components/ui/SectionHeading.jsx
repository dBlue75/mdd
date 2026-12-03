import React from 'react';
import { BRAND, BRAND_FONT, SPACE } from '../../constants/theme';

// kind="title": a card title (sentence case). kind="group": a small uppercase group label.
export default function SectionHeading({ children, kind = 'title', style }) {
  if (kind === 'group') {
    return (
      <h2 style={{ fontSize: 12, fontWeight: 600, color: BRAND.muted, letterSpacing: '.12em', textTransform: 'uppercase', marginBottom: SPACE.md, ...style }}>
        {children}
      </h2>
    );
  }
  return (
    <h2 style={{ fontFamily: BRAND_FONT.heading, fontSize: 18, fontWeight: 600, color: BRAND.ink, marginBottom: SPACE.md, ...style }}>
      {children}
    </h2>
  );
}
