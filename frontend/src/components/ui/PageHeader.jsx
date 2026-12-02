import React from 'react';
import { THEME, TYPE, SPACE } from '../../constants/theme';

// Page title block: optional eyebrow, title, subtitle, and actions on the right.
export default function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: SPACE.lg, flexWrap: 'wrap', marginBottom: SPACE.xl }}>
      <div>
        {eyebrow && (
          <div style={{ fontSize: TYPE.micro, fontWeight: 700, color: THEME.slateText, letterSpacing: '.16em', textTransform: 'uppercase', marginBottom: SPACE.xs }}>
            {eyebrow}
          </div>
        )}
        <h1 style={{ fontSize: TYPE.h1, fontWeight: 700, color: THEME.tealText, lineHeight: 1.2 }}>{title}</h1>
        {subtitle && <div style={{ fontSize: TYPE.body, color: THEME.slateText, marginTop: SPACE.xs }}>{subtitle}</div>}
      </div>
      {actions && <div style={{ display: 'flex', gap: SPACE.sm, flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  );
}
